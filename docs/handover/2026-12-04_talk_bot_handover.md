# 인수인계: 대화형 봇과 선택 로그 (2026-12-04)

재개 키워드: "봇 로그 이어서"

## TL;DR
1. 국문 홈과 영문 홈에 첫 화면 선택 상자와 구석 「채팅으로 묻기」 봇을 붙이고, 질문으로 둘러보는 `/talk/`와 영문 `/en/talk/`를 라이브했다(main `fc43baa`).
2. 방문자가 누른 선택은 구글 시트 한 장(`log` 탭)에 15칸으로 쌓인다. 블로그 여행 도우미 봇(site=nomadloglab)도 같은 시트에 쌓인다.
3. 남은 일은 지인에게 링크를 돌려 로그를 모으고, 그 로그로 홈 교체 여부를 정하는 것. 본부장 결정 대기 4건.

## 무엇이 라이브인가 (henry-portfolio main `fc43baa`)
| 주소 | 내용 |
|---|---|
| 국문 홈 `/` | 첫 화면 선택 상자, 구석 「채팅으로 묻기」 버튼과 질문창 |
| 영문 홈 `/en/` | 같은 봇의 영문판(「Ask by chat」) |
| `/talk/` | 질문으로 둘러보는 단독 페이지(noindex) |
| `/en/talk/` | 그 영문판. `build-en.mjs`가 `site/talk/index.html`에서 만든다 |

홈 동작(`site/talk/home.js`)
- 로더가 끝나면 선택 상자 「안녕하세요. 어떻게 보시겠어요?」 / 「전체 페이지 보기」 / 「채팅을 통해 가이드 받기」. 탭마다 한 번(sessionStorage `talk_gate`). 주소에 #구역이 있거나 이미 고른 탭이면 띄우지 않는다. Esc와 바깥 누르기는 전체 보기와 같고 기록은 dismiss.
- 전체 페이지 보기: 버튼 위 말풍선 「보시다가 필요한 부분은 채팅으로 물어보세요. 해당 내용으로 안내해 드려요.」 8초 또는 누르면 사라짐.
- 가이드 받기: 질문창이 바로 열린다. 구석 버튼은 봇 얼굴 아이콘과 「채팅으로 묻기」. 버튼 옆 X는 그 탭에서 버튼 숨김.
- 카드의 「사이트에서 이 부분 보기」는 창을 접고 홈의 해당 구역으로 이동.
- 언어 전환(EN/KO)은 선택 상자와 창 머리 줄, `/talk/` 머리 줄에 항상 있다. 창이 열린 채 바꾸면 다른 언어 홈에서 열린 채 첫 질문부터, 선택 상자는 다시 안 뜬다.
- 고르거나 누르기 전에는 world.json, log.js, talk.js를 불러오지 않는다(요청 0).

역할 칩 5개와 회사 카드(채용 검토 → 역할)
| 칩 | 카드 |
|---|---|
| 라이브 서비스 기획 | 달콤소프트 |
| 기획 디렉터 | 달콤소프트 |
| 기획자 | 달콤소프트, 네오위즈 |
| 사업 PM | 넥슨 코리아, 원더피플/에이스톰, 스카이피플, 소프트닉스 |
| 개발 PM | 넷마블 블루, 넵튠 레전드, 원더피플/에이스톰 |

## 파일 지도
- `site/talk/world.json`: 문답 정본. 질문 그래프(nodes, topics, job, more), 카드, 화면 문구(ui), `log_endpoint`, 맨 아래 `en`(국문 → 영문 사전). 사이트에서 옮긴 문장은 원문 그대로, 새 문장은 `"draft": true`.
- `site/talk/talk.js`: 그래프를 따라 그린다. `/talk/`는 자동으로, 홈은 `TalkUI.mount`로 창 안에 그린다. html lang이 en이면 `en` 사전으로 바꿔 그린다.
- `site/talk/log.js`: 기록(TalkLog). `site/talk/home.js`, `home.css`: 홈 선택 상자, 말풍선, 버튼과 창.
- `site/talk/index.html`, `talk.css`, `talk-ui.css`: `/talk/` 페이지와 공용 부품 모양.
- `scripts/talk-en.mjs`: `en` 사전의 사이트 문장 값을 `site/i18n/en.json`에서 채운다. `--check`는 어긋남만 검사. draft 영문은 사람이 world.json에서 직접 고친다.
- `scripts/build-en.mjs`: 영문 홈과 `/en/talk/` 생성, 한글 잔존 검사.
- `scripts/talk-log/Code.gs`: 시트에 붙은 받는 쪽 코드 정본.
- 검증: `loop/talk-lab/verify-home.mjs`, `verify-talk.mjs`(git 제외 폴더, 로컬에만 있음).

## 로그
- 15칸: ts, site, session, seq, type, node, answer, path, entry, role, ref, lang, vw, mobile, page
- type 8개: choice, expand, link, back, restart, end, open, close
- 홈에서 추가된 값: node `gate` answer full / guide / dismiss, node `launcher` type open, close(answer panel / jump / hide), 구역 이동 type link answer `section_<구역 id>`, 언어 전환 type link answer `lang_en` / `lang_ko`(node gate, launcher, bar)
- lang 칸은 브라우저 언어다. 보고 있던 화면 언어는 page 칸(`/`, `/en/`, `/talk/`, `/en/talk/`)으로 구분한다.
- 전송은 라이브 호스트(`bluedaylol80.github.io`)에서만. 로컬에서는 콘솔(`[talk-log]`)에만 찍힌다. `?debug=1`이면 화면에 기록 목록.

## 받는 쪽
- 구글 스프레드시트 id `1vKhmoXLeo527VmoC6GSC4Xt9-qWNiUzGawiAMqzvw30`의 `log` 탭. 시트 이름은 아직 「제목 없는 스프레드시트」.
- 읽기: 시트 주소 뒤에 `/gviz/tq?tqx=out:csv&sheet=log`.
- 시트에 연결된 Apps Script 웹앱, 배포 버전 2, `@OnlyCurrentDoc`, 실행=본부장 계정, 액세스=모든 사용자. 웹앱 주소는 `site/talk/world.json`의 `log_endpoint`.
- 코드를 고치면 편집기에 붙여 넣고 「배포 관리 → 수정 → 새 버전」으로 올려야 주소가 유지된다.
- 같은 시트에 블로그 봇(site=nomadloglab)도 쌓인다. 블로그 쪽 문서: HT_multi `blog/_workspace/blogger_global_2026-10/HANDOVER_2026-10-19.md` 맨 위 블록.

## 오늘 같이 바뀐 것
- 조직 재편 문장(`c130e98`, `445c6d4`): 국문 홈, en.json, talk, pdf 페이지, PDF 두 개에 반영. 노션 이력서와 Word 이력서의 같은 문장은 고치지 않았다.

## 확인한 것
- 라이브 4개 주소와 home.js, world.json이 커밋과 바이트 일치.
- 라이브에서 gate full → open → hire → biz_pm → lang_en → 영문 홈 open → hire 가 시트에 기록됨.
- 웹앱 시험: 정상 기록 ok, 거부 3종 skip.

## 되돌리기
- main을 `445c6d4`로: 홈 선택 상자, 채팅 버튼, 영문 봇이 빠지고 `/talk/`만 남는다.
- main을 `4d3a0b4`로: 봇 전체가 빠진다(`adaaf7e`가 첫 봇 커밋). 이 경우 조직 재편 문장 정정(`c130e98`, `445c6d4`)도 함께 빠지므로 다시 넣어야 한다.
- 로그 수신 중단: Apps Script 배포 보관처리.

## 본부장 결정 대기
1. 개발 PM 아래 넷마블 블루 카드 「KON 스튜디오 사업PM」, 원더피플/에이스톰 카드 「사업팀 파트장」 직함 표기를 그대로 둘지.
2. 휴대폰 폭에서 말풍선이 8초 동안 「연락처 확인하기」 버튼 일부를 가리는 것.
3. 역할 칩 영문(Live game design, Design director, Game designer, Business PM, Development PM)과 draft 문장 말투.
4. 시트의 시험 줄 삭제와 시트 이름 변경(본부장 직접). 시트는 12-04 기준 47줄이고 대부분 시험 줄. 01:18 UTC쯤 nomadloglab의 jeju>days>food>see>plan>beach>restart 기록은 본부장 것인지 미확정.

## 다음 일
- 지인에게 링크 전달 → 로그 판독 → 홈 교체 여부 판단.
- 「지금 만드는 것」에 가계부 다음 항목 추가.

## 함정
- 크롬 확장으로 구글 화면과 github.io는 스크린샷과 find가 시간 초과난다. javascript_tool로 좌표를 구해 좌표 클릭. 권한 승인 창은 본부장 직접.
- 라이브 대조는 `git show HEAD:파일`과 바이트 비교(로컬 파일은 줄바꿈이 달라 다르게 나온다).
- 빌더(build-deck, build-pdf)를 돌리면 덱 발행일 줄과 PDF 바이트가 바뀐다. 글자가 안 바뀌었으면 되돌린다.

## AI 조직도 슬롯
| 슬롯 | 현 모델 | 소진 시 대체 | 이번 세션 실제 사용 |
|---|---|---|---|
| R1 | Fable 5.2 | Opus 5.5 | 설계, 검수, 크롬 조작 |
| R2 | Codex GPT-6 Astra high | Fable 5.2 | 감리 1회 |
| R3 | Opus 5.5 | effort 상향 뒤 Fable 5.2 | 시공 |
| R4, R5 | Sonnet 5.5, Haiku 5.5 | | 미사용 |

소진 발생 없음.
