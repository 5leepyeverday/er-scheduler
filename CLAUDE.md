# Claude 컨텍스트 - 응급실 근무 일정 생성기

## 프로젝트 개요

VHS 응급실 근무 일정을 자동으로 생성하는 정적 웹앱.
GitHub Pages로 배포 예정.

## 기술 스택

- **순수 HTML + CSS + JavaScript** (프레임워크 없음)
- **SheetJS (xlsx.js)**: Excel 파일 생성 (CDN)
- **GitHub Pages**: 무료 정적 호스팅

## 핵심 비즈니스 로직

상세 내용은 [SCHEDULE_RULES.md](./SCHEDULE_RULES.md) 참조.

요약:
- 데이/나이트 2교대
- 나이트 다음날 데이 동일 인물 불가 (이월 처리 포함)
- 평일데이/평일나이트/휴일데이/휴일나이트 균등 분배
- 직원은 A, B, C, D... 표기 (의사 수만 입력받음)
- 휴일 = 토/일 + 한국 공휴일

## 파일 구조 (예정)

```
/
├── index.html          # 메인 페이지 (입력 폼)
├── style.css           # 스타일
├── app.js              # 메인 로직 (입력 처리, UI)
├── scheduler.js        # 일정 생성 알고리즘
├── holidays.js         # 한국 공휴일 데이터
├── exporter.js         # Excel/CSV 출력
├── SCHEDULE_RULES.md   # 근무 원칙 문서
└── CLAUDE.md           # 이 파일
```

## 주요 결정 사항

| 항목 | 결정 |
|------|------|
| 직원 입력 | 이름 없음, 의사 수만 입력 → A/B/C... 자동 생성 |
| 휴일 기준 | 토/일 + 한국 공휴일(대체공휴일 포함) |
| 이월 처리 | 전달 마지막 나이트 근무자 입력받아 제약 적용 |
| 인원 상한 경고 | 5명 이상 시 경고 (오류 아님) |
| 제약 미충족 시 | 최선 결과 반환 + 위반 항목 경고 표시 |
| 주 출력 형식 | Excel (.xlsx), 색상 코딩 포함 |
| 보조 출력 | CSV |

## GitHub Pages 배포 방법

1. GitHub에 repository 생성
2. 파일 push
3. Settings → Pages → Source: main branch / root
4. 배포 URL: `https://<username>.github.io/<repo-name>/`
