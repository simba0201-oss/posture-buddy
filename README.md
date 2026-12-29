<p align="center"><img src="build/icon.png" width="160" alt="Posture Buddy 아이콘"></p>

# Posture Buddy

일정 시간마다 허리를 펴라고 알려 주고, 3D 캐릭터가 나와 함께 체조하는 데스크톱 앱입니다.

<p align="center">
  <img src="assets/sport/f_peek.png" height="200" alt="스포츠 운동복 여자 캐릭터">
  <img src="assets/yoga/m_peek.png" height="200" alt="요가 운동복 남자 캐릭터">
  <img src="assets/white/f_peek.png" height="200" alt="흰색 운동복 여자 캐릭터">
</p>

## 기능

- **허리 펴기 알림**: 20분, 30분, 50분 또는 1~180분 중 원하는 간격으로 알려 줍니다. 남은 시간은 메뉴 막대에 표시됩니다.
- **3D 체조**: 목, 어깨, 손목, 옆구리, 허리 스트레칭을 약 2분 20초 동안 음성 안내와 함께 따라 합니다.
- **캐릭터와 운동복**: 여자·남자 캐릭터와 스포츠·요가·흰색 운동복을 고를 수 있습니다.
- **빼꼼**: 체조 사이사이에 캐릭터가 화면 가장자리에서 잠깐 나타납니다. 간격을 바꾸거나 끌 수 있습니다.
- **오늘은 건너뛰기**: 누르면 그날은 쉬고, 다음 날 저절로 다시 시작합니다.

설정은 내 컴퓨터에만 저장됩니다.

## 설치 (Apple 칩 Mac)

1. [Releases](https://github.com/simba0201-oss/posture-buddy/releases)에서 `.dmg` 파일을 내려받아 엽니다.
2. Posture Buddy를 **응용 프로그램** 폴더로 끌어다 놓고 실행합니다.
3. Apple 개발자 서명이 없는 앱이라 처음 실행할 때 막힐 수 있습니다. 이때는 **시스템 설정 → 개인정보 보호 및 보안**에서 **그래도 열기**를 누릅니다.

앱은 Dock이 아니라 화면 위쪽 메뉴 막대에 나타납니다. 아이콘을 누르면 설정을 열거나 종료할 수 있습니다.

## 직접 실행하기

[Node.js](https://nodejs.org)가 필요합니다.

```bash
git clone https://github.com/simba0201-oss/posture-buddy.git
cd posture-buddy
npm install
npm start        # 실행
npm run dist     # 설치 파일 만들기 (dist 폴더)
```

## 사용한 오픈소스

- [Electron](https://www.electronjs.org) (MIT)
- [Three.js](https://threejs.org) (MIT, [라이선스 전문](assets/3d/three-LICENSE.txt))
