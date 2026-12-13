import {buildCurriculum} from './xplore-curriculum.mjs';

const folder='01. Projects/X-Plore';
export const studyHubPath=`${folder}/X-Plore MOC.md`;
export const studyNotePath=entry=>`${folder}/${entry.file}`;

export function renderStudyHub(entries){
 const {groups,paths,entryByStage}=buildCurriculum(entries);
 const noteLink=stage=>{
  const entry=entryByStage.get(stage);
  return `[[${studyNotePath(entry).replace(/\.md$/,'')}|${entry.title}]]`;
 };
 const pathHeading=path=>path.title+' 학습 경로';
 const pathSections=paths.map(path=>[
  `### ${pathHeading(path)}`,
  path.description,
  `**시작 조건** ${path.prerequisite}\n\n**완료 기준** ${path.outcome}`,
  path.stages.map((stage,index)=>`${index+1}. ${noteLink(stage)}`).join('\n'),
 ].join('\n\n'));
 const groupSections=groups.map(group=>[
  `### ${group.title}`,
  group.description,
  group.stages.map(stage=>`- ${noteLink(stage)}`).join('\n'),
 ].join('\n\n'));

 return [
  '---\ntags: [x-plore, moc, study]\ncreated: 2026-12-06\ncssclasses: [blog-reader]\n---',
  '# X-Plore 학습실',
  `한국어 학습 글 ${entries.length}편 · [웹 학습실](https://lowshot31.github.io/study/x-plore/#book)`,
  '[[#추천 학습 순서]] · [[#주제별 본문]]',
  '## 추천 학습 순서',
  paths.map(path=>`- [[#${pathHeading(path)}|${path.title}]]`).join('\n'),
  ...pathSections,
  '## 주제별 본문',
  groups.map(group=>`- [[#${group.title}]] · ${group.stages.length}편`).join('\n'),
  ...groupSections,
  '## 작성과 게시',
  '[[Wiki/웹 제작 파이프라인|웹 제작 파이프라인]] · [[01. Projects/프로젝트 블로그 MOC|프로젝트 정리]]',
  '이 폴더에서 편집한 학습 글은 sync-in과 build 명령으로 블로그에 반영합니다.',
 ].join('\n\n')+'\n';
}
