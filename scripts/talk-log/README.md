# 대화형 페이지 선택 로그 받기 (배포 순서)

1. Google 스프레드시트를 새로 만든다(시트 이름 `log`는 첫 기록 때 자동 생성).
2. 시트 메뉴 확장 프로그램 > Apps Script 에서 `Code.gs` 내용을 그대로 붙여넣고 저장한다.
3. 배포 > 새 배포 > 유형 「웹 앱」, 실행 사용자 「나」, 액세스 권한 「모든 사용자」로 배포하고 권한을 승인한다.
4. 나온 웹 앱 주소(`https://script.google.com/macros/s/.../exec`)를 `site/talk/world.json`의 `log_endpoint`에 넣는다.
5. 되돌리기: 배포 > 배포 관리에서 그 배포를 「보관처리」 하고, `log_endpoint`를 빈 문자열로 되돌린다.
