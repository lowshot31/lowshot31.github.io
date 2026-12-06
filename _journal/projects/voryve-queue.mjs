// A small all-audio fixture for the RC5 QueueBuilder example. Each song has a single credit.
const candidates = [
  ['잔물결','루프'], ['긴 오후','루프'], ['유리창','루프'],
  ['긴 오후 (Official Audio)','루프'], ['두 시','미온'], ['다음 계절','루프'], ['서쪽 창','미온'],
];

function queueFor(seedArtist) {
  const counts = new Map();
  const seen = new Set();
  return candidates.map(([title,artist])=>{
    const key = title.replace(' (Official Audio)','')+'|'+artist;
    const count = counts.get(artist) ?? 0;
    const cap = artist === seedArtist ? 4 : 2;
    let reason = '';
    if (seen.has(key)) reason = '같은 녹음';
    else if (count >= cap) reason = '가수별 한도';
    else {
      seen.add(key);
      counts.set(artist,count+1);
    }
    return {title,artist,reason};
  });
}

export function voryveQueueDemo(esc) {
  const artists = ['루프','미온'];
  const panels = artists.map((artist,index)=>{
    const tracks = queueFor(artist);
    const kept = tracks.filter(track=>!track.reason).length;
    let position = 0;
    const rows = tracks.map(({title,artist,reason})=>
      `<li class="${reason?'queue-out':'queue-in'}"><span class="queue-track"><b>${esc(title)}</b><small>${esc(artist)}</small></span><span class="queue-verdict">${reason ? '제외 · '+esc(reason) : '추가 '+(++position)}</span></li>`
    ).join('');
    return `<div class="queue-result queue-state-${index}" role="region" aria-label="${esc(artist)}의 곡 다음에 추가되는 대기열"><p class="queue-count">후보 7곡 <span aria-hidden="true">→</span> <strong>${kept}곡 추가</strong></p><ol>${rows}</ol></div>`;
  });
  return `<figure class="queue-demo" id="queue-demo"><figcaption>마지막 곡의 가수를 바꾸면 무엇이 달라질까?</figcaption>
    <p>같은 후보 7곡을 그대로 두고 대기열 마지막 곡의 가수만 바꿔 보세요. 다른 가수의 곡은 두 곡까지, 마지막 곡과 가수가 같으면 네 곡까지 이번 묶음에 들어갑니다.</p>
    <fieldset><legend>대기열 마지막 곡의 가수</legend><div class="queue-pick">${artists.map((name,i)=>`<label><input type="radio" name="queue-seed" value="${i}" ${i===0?'checked':''}><span>${esc(name)}</span></label>`).join('')}</div>
    ${panels.join('')}</fieldset><small class="queue-note">가상의 단독 가수와 곡명으로 구성한 예시입니다. 후보를 받아온 이후의 순서와 제외 사유를 보여줍니다. RC5 · QueueBuilder.kt · 6ae163b</small></figure>`;
}
