# TabletopAccessories

보드게임 및 테이블탑 플레이를 위한 반응형 웹 액세서리 도구 모음입니다. React + Three.js + Vite로 구현되었습니다.

## 🌐 배포 주소 (Live Demo)

👉 **[https://sqoff.github.io/TabletopAccessories/](https://sqoff.github.io/TabletopAccessories/)**

---

## 🚀 기술 스택

- React 18
- Three.js
- Vite 5
- Node.js >= 24

## 📱 실행 방법

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:5173/` 로 접속합니다.

같은 네트워크의 모바일 기기(스마트폰/태블릿)에서 접속하려면:

```bash
npm run dev -- --host
```

빌드:

```bash
npm run build
npm run preview
```

안드로이드 APK 빌드 (Capacitor, JDK 21 + Android SDK 필요):

```bash
npm run apk
# 결과물: android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 🛠️ 제공 기능

### 1. 메인 메뉴 (초기 진입 허브)
- 모든 기능을 한눈에 보고 원하는 도구로 빠르게 이동할 수 있는 반응형 허브 화면입니다.
- 각 기능 화면 상단의 `← 메뉴` 버튼을 통해 언제든지 초기 화면으로 돌아올 수 있습니다.

### 2. 이중 회전 다이얼 (Dual Dial)
- **10포인트 슬롯 창 회전 다이얼 카운터**
- 다이얼을 탭/클릭하면 36°씩 시계방향으로 회전하여 안쪽 포인트의 노출 상태를 조절할 수 있습니다.

### 3. 멀티 터치 선/순서 뽑기 (Multi-Touch Finger Picker)
- **모바일/태블릿 동시 터치 감지** (`Touch Events API`)
- 여러 명이 화면에 동시에 손가락을 대면 2.5초 카운트다운 후 1명을 무작위로 당첨자로 선정합니다.
- 데스크탑 환경에서는 마우스 클릭으로 터치 포인트를 추가하여 시뮬레이션할 수 있습니다.

### 4. 3D N면체 주사위 롤러 & 쉐이크 (3D Dice Roller)
- **Three.js 기반 3D 다면체 지오메트리 렌더링**
- **2~N면체 주사위 지원**: d2(동전), d4(사면체), d6(육면체), d8(팔면체), d10(십면체), d12(십이면체), d20(이십면체), d100 및 사용자 지정 $N$면체
- **인터랙티브 3D 조작**: 마우스/터치 드래그로 360° 자유 회전 및 빠른 튕기기(Flick)로 던지기 지원
- **스마트폰 흔들기 감지**: `DeviceMotionEvent` 가속도 센서 연동 (iOS 권한 요청 지원)
- 굴리기 3D 회전 애니메이션, 결과값 도출 및 최근 기록 히스토리

### 5. 진동 플레이 (Vibration Player, 안드로이드 전용)
- **프리셋 선택 + 단계 편집**: 지속/심장박동/파도/톡톡/SOS 프리셋을 고르고 단계별 진동·쉼 시간(ms)을 수정하거나 추가
- **세기 조절 (10~200%)**: Vibration API에는 세기 옵션이 없어 짧은 켜짐/꺼짐 펄스로 체감 세기를 흉내 냄. 200%는 기기 최대(항상 켜짐), 기본값 100%는 그 절반으로, 폰마다 다른 모터 세기에 맞춰 위아래로 조절 가능
- 재생을 누르면 정지할 때까지 패턴을 반복하며, 재생 중에는 화면 꺼짐 방지(`Wake Lock API`)
- iOS(Safari/Chrome)는 Vibration API를 지원하지 않음
- **안드로이드 APK**: Android WebView는 `navigator.vibrate`를 무시하므로 네이티브 플러그인(`PatternVibratorPlugin.java`)으로 진동을 재생. 진폭 제어를 지원하는 기기는 실제 모터 세기(200% = 255)로 조절

---

## 📁 프로젝트 구조

```
TabletopAccessories/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── App.css
    └── components/
        ├── MainMenu.jsx / MainMenu.css         # 초기 진입 허브 화면
        ├── TopBar.jsx / TopBar.css             # 상단 네비게이션 & 뒤로가기
        ├── Dial.jsx / Dial.css                 # 기본 다이얼 SVG 컴포넌트
        ├── DualDialView.jsx / .css             # 이중 다이얼 뷰
        ├── MultiTouchPicker.jsx / .css         # 멀티터치 순서 뽑기 뷰
        ├── DiceRoller.jsx / .css               # 주사위 제어 & 설정 뷰
        ├── Dice3DCanvas.jsx / .css             # Three.js 기반 3D 주사위 캔버스
        └── VibrationPlayer.jsx / .css          # 진동 패턴 반복 재생 뷰
```
