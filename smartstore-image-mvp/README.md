# 셀러 작업대

스마트스토어의 대표·추가 이미지 등록을 준비하는 브라우저 앱입니다. 현재 브라우저에서 `index.html`을 열거나, `smartstore-image-mvp` 폴더에서 다음 명령으로 실행할 수 있습니다.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

서버로 실행한 경우 브라우저에서 `http://127.0.0.1:8765/`를 여세요. **예제로 체험**을 누르면 사진 1장과 SKU 목록이 로드되어 정상 매칭과 누락된 사진을 확인할 수 있습니다. 라이브러리를 함께 제공하며 사진과 엑셀은 브라우저 메모리에서 처리합니다.

## 내 파일로 사용하기

1. JPG, PNG, WebP 사진을 선택하거나 끌어다 놓습니다. 한 작업에서 300장까지 추가할 수 있습니다.
2. XLSX, XLS 또는 CSV를 추가합니다. 첫 데이터 행 위에 열 제목이 필요합니다. **SKU 양식 받기**로 생성한 CSV를 Excel에서 열 수 있습니다.
3. 필요한 경우 워크시트와 SKU 열 및 사진 파일명 열을 선택합니다. `SKU`, `상품코드`, `판매자상품코드` 등 일반적인 열 이름은 자동으로 선택합니다.
4. 이미지 배치와 매칭 결과를 확인하고 **ZIP 만들기**를 누릅니다. 준비가 끝나면 **ZIP 다운로드**로 저장합니다. 누락·중복·변환 실패가 표시된 항목은 건너뜁니다.

| SKU | 사진 파일명 |
| --- | --- |
| CUP-001 | mug-blue.jpg |
| CUP-001 | mug-side.png |
| BAG-002 | BAG-002_front.jpg |

- 사진 파일명은 확장자를 포함해 기입하는 것이 안전합니다. 사진이 여럿이면 같은 SKU로 행을 추가하거나 한 셀에 줄바꿈으로 입력할 수 있습니다.
- SKU의 사진 파일명 셀이 모두 비어 있으면 `SKU.jpg`, `SKU_01.png`, `SKU-앞면.webp` 같은 원본 이름에서 SKU를 찾습니다. 원본 파일명이 비슷하거나 서로 다른 상품을 가리킬 수 있는 경우 사진 이름 또는 엑셀을 수정한 뒤 다시 확인하세요.
- 출력은 `SKU_01.jpg`, `SKU_02.jpg`처럼 번호를 붙인 1000×1000 JPG입니다. 원래 배율을 유지하며 전체를 흰 배경에 담거나 중앙을 기준으로 정사각형을 채웁니다. 네이버 권장 크기에 맞춘 일반 상품 이미지용 기능입니다. [네이버 공식 안내](https://help.sell.smartstore.naver.com/faq/content.help?faqId=3378)
- 앞자리 0이 중요한 SKU는 엑셀에서 텍스트 형식으로 보관하세요. 숫자 셀은 이미 엑셀에서 정밀도가 유실됐을 수 있습니다.

## 포함 라이브러리와 예제

- [SheetJS Community Edition 0.20.3](https://docs.sheetjs.com/docs/getting-started/installation/standalone/)이 엑셀 읽기를 처리합니다. Apache-2.0 라이선스는 `vendor/sheetjs-LICENSE.txt`에 있습니다.
- [fflate 0.8.3](https://www.npmjs.com/package/fflate)으로 ZIP을 만듭니다. MIT 라이선스는 `vendor/fflate-LICENSE.txt`에 있습니다.
- `demo.js`에 예제 JPG를 넣었습니다. 기본 이미지 생성 도구를 사용했고, 프롬프트는 아래와 같습니다.

> Use case: product-mockup. Asset type: sample seller product photo for a Korean Smart Store image processing demo. Generate a realistic landscape e-commerce packshot of a single muted periwinkle blue ceramic coffee mug with a loop handle on a very light warm gray seamless studio background. Mug centered, fully visible, with extra negative space to the left and right, soft daylight and a subtle contact shadow. Fine matte glaze texture. No text, label, logo, props or watermark.
