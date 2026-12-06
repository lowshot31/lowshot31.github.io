export const coreSnippets = {
  "note-pilot": [
    {
      title: "평문 답변을 현재 노트에 붙일지 판별한다",
      path: "main.js",
      firstLine: 2361,
      language: "JavaScript",
      code: `    if (!hasVaultWriteIntent(question)) {
      return false;
    }

    const displayAnswer = stripVaultActionJsonFromModelAnswer(answer);
    if (!displayAnswer) {
      return false;
    }

    const view = await this.getActiveMarkdownView();
    if (!view?.file?.path) {
      return false;
    }

    const fallbackJson = buildAppendCurrentNoteActionJson({
      path: view.file.path,
      content: displayAnswer,
    });`,
      explanation: "패널에서 정식 파일 제안을 찾지 못했을 때 원래 질문의 쓰기 의도를 검사한다. 설명만 요청했다면 여기서 끝나고, 추가를 요청했다면 현재 열린 노트와 답변으로 별도 제안을 만든다.",
      cases: [0, 1],
    },
    {
      title: "취소한 추가 제안은 실행하지 않는다",
      path: "main.js",
      firstLine: 2381,
      language: "JavaScript",
      code: `    const reviewedJson = await openPromptPreview(this.app, fallbackJson, {
      title: uiText.reviewAppendFallback,
      description: uiText.reviewAppendFallbackDescription,
      confirmLabel: uiText.appendToNote,
      summaryItems: summarizeVaultActions(parseVaultActionJson(fallbackJson)),
      pathBases: await this.buildPathBaseOptions(),
      preventBackgroundClose: true,
      uiLanguage: this.settings.uiLanguage,
    });
    if (!reviewedJson) {
      return true;
    }`,
      explanation: "추가 대상과 내용 요약을 넣은 검토 창을 열고 그 결과를 기다린다. 취소해 값이 돌아오지 않으면 여기서 반환하므로 회의 노트에는 문장이 추가되지 않는다.",
      cases: [1],
    },
    {
      title: "저장 위치를 바꾸면 파일명만 옮긴다",
      path: "main.js",
      firstLine: 297,
      language: "JavaScript",
      code: `function rewriteActionPathsForBase(actions = [], basePath = "") {
  return actions.map((action) => {
    if (!action || typeof action !== "object" || !action.path) {
      return action;
    }
    return {
      ...action,
      path: joinVaultPath(basePath, getPathBasename(action.path)),
    };
  });
}`,
      explanation: "각 작업에서 경로의 마지막 이름만 골라 새 기준 폴더와 합친다. 예시에서 현재 폴더를 누르면 초안/결정.md의 파일명만 프로젝트/봄으로 옮겨진다.",
      cases: [2],
    },
    {
      title: "앞 작업의 완료를 기다린 뒤 다음 작업을 시작한다",
      path: "main.js",
      firstLine: 778,
      language: "JavaScript",
      code: `async function executeVaultActions(vault, actions = []) {
  if (!Array.isArray(actions)) {
    throw new Error("actions must be an array.");
  }

  const results = [];
  for (const action of actions) {
    results.push(await executeVaultAction(vault, action));
  }
  return results;
}`,
      explanation: "반복문 안에서 작업 하나가 끝날 때까지 기다리고 그 결과를 차례로 담는다. 두 번째 작업에서 점검표를 찾지 못해 오류가 나면 첫 번째 결정 노트는 남고 세 번째 공유 노트는 만들어지지 않는다.",
      cases: [3],
    },
  ],
  "orchestra": [
    {
      title: "낮은 위험이면 사람의 추가 의견 없이 진행한다",
      path: "orchestra/discord_bot.py",
      firstLine: 443,
      language: "Python",
      code: `        if risk == "LOW":
            # 자동 승인 — HITL 없이 바로 finalize
            await publisher.send_message(
                channel_name=workspace.runs_channel_name,
                thread_name=workspace.run_thread_name,
                content=(
                    "## ⚡ 자동 승인 (Risk: LOW)\\n\\n"
                    "CEO가 위험도를 **LOW**로 평가했습니다. 자동으로 최종 명세 및 프로토타입 생성을 진행합니다."
                ),
            )
            await interaction.followup.send(
                f"Run created: \`{workspace.run_thread_name}\` (Risk: LOW, 자동 승인)",
                ephemeral=True,
            )
            await self._run_finalize(interaction, workspace.run_thread_name, "")`,
      explanation: "LOW 판정을 받으면 Discord에 자동 승인 사실을 알리고 최종화 함수를 호출한다. 세 번째 인수인 빈 문자열이 이번 별자리 퍼즐 기획에 추가 의견이 없다는 뜻이다.",
      cases: [0],
    },
    {
      title: "수정 창을 여는 동안에도 타이머는 흐른다",
      path: "orchestra/discord_bot.py",
      firstLine: 476,
      language: "Python",
      code: `            # 15초 대기 후 pending_stages에 아직 남아있으면 (사용자가 버튼을 안 눌렀으면) 자동 승인
            await asyncio.sleep(15)
            if workspace.run_thread_name in self.pending_stages:
                await self._run_finalize(interaction, workspace.run_thread_name, "")

        else:
            # HIGH — 기존과 동일한 HITL 버튼 표시
            view = InterventionView(self, workspace.run_thread_name)`,
      explanation: "중간 위험의 15초가 지나면 실행 이름이 대기 목록에 남아 있는지 확인한다. 수정 창만 연 상태에서는 이름이 아직 남아 있어 빈 의견으로 최종화가 시작되고, 높은 위험 분기는 사람의 응답을 받을 화면을 만든다.",
      cases: [1, 2],
    },
    {
      title: "대기 목록에서 꺼낸 승인은 다시 받을 수 없다",
      path: "orchestra/discord_bot.py",
      firstLine: 498,
      language: "Python",
      code: `    async def _run_finalize(self, interaction: discord.Interaction, run_key: str, intervention: str) -> None:
        if run_key not in self.pending_stages:
            try:
                await interaction.followup.send("진행 중인 기획이 없습니다. /tutti start 로 새로 시작하세요.", ephemeral=True)
            except discord.errors.InteractionResponded:
                pass
            return
\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20
        stage, workspace, env = self.pending_stages.pop(run_key)`,
      explanation: "실행 이름이 없으면 진행 중인 기획이 없다는 안내를 보내고 종료한다. 타이머가 먼저 꺼낸 실행이나 봇 재시작으로 메모리 목록이 비워진 실행은 저장된 초안 파일이 있어도 이 승인 경로로 이어지지 않는다.",
      cases: [1, 3],
    },
    {
      title: "원래 아이디어와 수정 의견을 다른 필드에 남긴다",
      path: "orchestra/workflow.py",
      firstLine: 324,
      language: "Python",
      code: `    return {
        "title": "Orchestra Generated Casual Game Spec",
        "source_idea": idea,
        "agent_mode": mode,
        "agent_preset": normalize_preset(preset),
        "project_instructions": project_instructions,
        "pipeline_progress": pipeline_progress or {},
        "session_target": "short",
        "human_intervention": intervention,`,
      explanation: "결과 스키마는 원래 요청을 source_idea에, 사람이 제출한 문장을 human_intervention에 저장한다. 높은 위험 사례에서는 최초의 60초 제한과 나중에 낸 30초 수정 조건이 각각 남아 둘을 대조할 수 있다.",
      cases: [0, 2],
    },
  ],
  "gidne": [
    {
      title: "ETF 시세가 빠져도 섹터 행은 남는다",
      path: "src/lib/indicators.ts",
      firstLine: 30,
      language: "TypeScript",
      code: `  const sectors: SectorData[] = SECTOR_ETFS.map(etf => {
    const quote = quotes.get(etf.ticker);

    return {
      ticker: etf.ticker,
      name: etf.name,
      color: etf.color,
      cycle: etf.cycle,
      price: quote?.price ?? 0,
      change: quote?.change ?? 0,
      changePercent: quote?.changePercent ?? 0,
      rs: calculateRS(quote?.changePercent ?? 0, baselineChangePercent),
      rsRank: 0,       // 아래에서 계산
      rsRankChange: 0,  // 아래에서 계산
    };
  });`,
      explanation: "미리 정한 ETF 목록을 기준으로 한 행씩 만들고 응답이 없는 종목의 등락률에는 0을 넣는다. 기술 ETF만 빠진 사례에서 XLK 행은 유지되고 S&P 500의 +0.5%를 기준으로 상대강도가 −0.5%p가 된다.",
      cases: [2, 3],
    },
    {
      title: "상승한 시장의 폭과 평균 상대강도를 점수로 바꾼다",
      path: "src/lib/market-pulse.ts",
      firstLine: 21,
      language: "TypeScript",
      code: `  // 1. 상승 섹터 비율 (40점 배점)
  const bullishSectors = sectors.filter(s => s.changePercent > 0).length;
  const totalSectors = sectors.length || 1;
  const sectorScore = (bullishSectors / totalSectors) * 40;

  // 2. RS 평균 강도 (30점 배점)
  // RS 평균이 +2% 이상이면 만점, -2% 이하이면 0점
  const avgRS = sectors.reduce((sum, s) => sum + s.rs, 0) / totalSectors;
  const rsNormalized = Math.max(0, Math.min(1, (avgRS + 2) / 4)); // -2~+2 → 0~1
  const rsScore = rsNormalized * 30;`,
      explanation: "11개 중 7개가 오르면 상승 비율에 곱하는 40점 항목에서 약 25.45점을 얻고, 평균 상대강도 +0.50%p는 18.75점이 된다. VIX만 바꾼 사례에서는 이 두 값이 유지된다.",
      cases: [0, 1, 2, 3],
    },
    {
      title: "VIX가 없으면 20으로 계산하고 마지막에 한 번 반올림한다",
      path: "src/lib/market-pulse.ts",
      firstLine: 34,
      language: "TypeScript",
      code: `  const vixValue = vixQuote?.price ?? 20;
  const vixNormalized = Math.max(0, Math.min(1, (35 - vixValue) / 20)); // 35~15 → 0~1
  const vixScore = vixNormalized * 20;

  // 4. 보합 보너스 (10점 배점)
  // 상승 섹터가 대부분이면 보너스
  const breadthRatio = bullishSectors / totalSectors;
  const breadthScore = breadthRatio * 10;

  // 총점
  const score = Math.round(sectorScore + rsScore + vixScore + breadthScore);
  const clampedScore = Math.max(0, Math.min(100, score));`,
      explanation: "VIX를 15에서 35로 바꾸면 변동성 점수만 20점 줄어든다. 응답이 없는 경우에는 20을 기본값으로 사용해 15점을 부여하고, 같은 상승 비율로 계산한 10점 항목까지 더한 뒤 총점을 반올림한다.",
      cases: [0, 1, 2, 3],
    },
    {
      title: "반올림한 점수를 시장 심리 등급에 대응시킨다",
      path: "src/lib/market-pulse.ts",
      firstLine: 72,
      language: "TypeScript",
      code: `function getPulseLabel(score: number): { label: string; emoji: string } {
  if (score <= 25) return { label: 'EXTREME FEAR', emoji: '🔴' };
  if (score <= 45) return { label: 'BEARISH', emoji: '🟠' };
  if (score <= 55) return { label: 'NEUTRAL', emoji: '🟡' };
  if (score <= 75) return { label: 'BULLISH', emoji: '🟢' };
  return { label: 'EXTREME GREED', emoji: '🔵' };
}`,
      explanation: "등급의 경계는 작은 점수부터 차례로 비교한다. 예시의 71점과 64점은 BULLISH, 51점은 NEUTRAL, 시세가 모두 빠져 기본값으로 계산된 30점은 BEARISH다.",
      cases: [0, 1, 2, 3],
    },
  ],
};
