/* ============================================================================
 *  config.js  —  서버 주소 등 배포·시연 설정은 여기만 고치면 됩니다.
 * ----------------------------------------------------------------------------
 *  프론트엔드의 모든 서버 통신은 assets/js/api.js 한 곳을 지나가며,
 *  전부 백엔드(FastAPI) 실서버로 갑니다. 엔드포인트 목록은 백엔드 docs/API_SPEC.md 참고.
 * ========================================================================= */
(function (global) {
  'use strict';

  /* ====================================================================
   * ★ 백엔드 서버 주소 — 배포·시연 때 여기 한 줄만 바꾸면 됩니다.
   *
   *   SERVER_URL = ''                              → 자동 결정 (아래 규칙)
   *   SERVER_URL = 'https://xxxx.ngrok-free.app'   → ngrok 등 터널 주소
   *   SERVER_URL = 'http://192.168.0.10:8000'      → 다른 PC 의 백엔드
   *
   *   자동 결정 규칙(빈 문자열일 때):
   *     - file:// 로 열었을 때              → http://localhost:8000
   *     - 백엔드가 직접 서빙(/app)했을 때    → 같은 원점 (포트 그대로)
   *     - 개발 서버(예: :5500)로 서빙했을 때 → 같은 호스트의 :8000
   *
   *   ⚠️ 터널 주소를 여기에 적어 커밋하지 마세요.
   *      ngrok 무료 터널은 재시작마다 주소가 바뀝니다. 커밋해 두면 그 순간
   *      저장소를 클론한 모두가 죽은 주소를 보게 되고, 공개 저장소라면
   *      살아 있는 동안 누구나 그 PC 로 접근할 수 있습니다.
   *
   *   시연 때는 주소 뒤에 ?server= 를 붙이세요.
   *      index.html?server=http://192.168.0.10:8000
   *   한 번 열면 브라우저에 기억되고, ?server= 만 붙이면 지워집니다.
   *   단, **허용 목록에 든 출처만** 받습니다(아래 ALLOWED_SERVER_ORIGINS).
   *   ngrok 같은 터널 주소는 그 목록에 한 줄 넣어야 붙습니다.
   * ================================================================== */
  /* ────────────────────────────────────────────────────────────────
     후보 목록 — 위에서부터 순서대로 두드려 보고 **먼저 응답하는 곳**에 붙습니다.

     한 줄만 두던 때는 그 한 곳이 죽으면 화면 전체가 죽었습니다. 배포된 EC2 를
     박아 두면 로컬에서 백엔드를 띄워 놓고도 EC2 로 나가고, 반대로 localhost 를
     박아 두면 배포본이 죽습니다. 그래서 순서만 정해 두고 실제 연결은 탐색으로
     정합니다.

     '' 는 **자동 결정**입니다(아래 autoBase 규칙 — 대개 같은 원점).
     이 항목을 맨 위에 두는 이유:
       · python main.py 로 띄워 /app/ 을 열면 같은 원점이 곧 백엔드라 즉시 맞습니다.
       · Cloudflare Pages 배포본에서는 같은 원점에 API 가 없어 빠르게 404 로
         떨어지고 다음 후보(EC2)로 넘어갑니다. 실패 비용이 한 번, 그것도 짧습니다.
     즉 로컬이 항상 옳게 붙고, 배포본은 한 번 헛다리를 짚는 대신 항상 붙습니다.

     ⚠️ 터널 주소(ngrok 등)는 여기에 적어 커밋하지 마세요. 재시작마다 바뀝니다.
        시연 때는 ALLOWED_SERVER_ORIGINS 에 넣고 ?server= 를 쓰세요(아래).
     ──────────────────────────────────────────────────────────────── */
  /* 2026-10 — EC2 는 비용 때문에 내렸습니다. 후보에 남겨 두면 방문할 때마다
     죽은 주소에서 2.5초씩 기다리므로 뺐습니다. 다시 켜면 ?server= 로 붙거나
     여기에 한 줄 되돌리면 됩니다. 아무 후보도 응답하지 않으면 녹화본(보관판,
     archive/)으로 뜹니다 — 아래 ready() 참고.
     2026-12 — 홈서버(hwaseong-api.2jang.dev)를 후보에 넣었습니다. 고정 도메인이고
     꺼져 있으면 Cloudflare 가 바로 오류를 돌려주므로 기다리는 시간이 짧습니다. */
  var SERVER_URLS = [
    '',                                 // 자동 — 백엔드가 /app/ 으로 직접 서빙 중일 때
    'https://hwaseong-api.2jang.dev',   // 홈서버(Cloudflare Tunnel). 꺼져 있으면 다음 후보로 넘어간다
    'http://localhost:8000'             // 로컬 백엔드
  ];

  /* 하위 호환 — 예전처럼 한 곳만 쓰고 싶으면 여기에 적습니다.
     값이 있으면 탐색을 건너뛰고 그 주소로 고정합니다. */
  var SERVER_URL = '';

  /* ── 서버 허용 목록 ─────────────────────────────────────────────────
     ?server= 는 링크 하나로 심을 수 있고 localStorage 에 영속됩니다. 그대로
     믿으면 admin.html?server=https://공격자 를 한 번 여는 것만으로 이후 모든
     관리자 요청이 관리자 토큰을 달고 그쪽으로 나갑니다. 그래서 서버 주소로
     받아 주는 출처를 정해 둡니다(관리자 토큰도 이 출처에만 붙습니다 — api.js).

       · 이 페이지와 같은 원점          백엔드가 /app/ 으로 직접 서빙할 때
       · 루프백(localhost·127.x·[::1]) 포트 무관 — 내 PC 안입니다
       · 사설망(10.·172.16–31.·192.168.) 페이지 자체를 로컬/사설망에서 열었을 때만
                                       (다른 PC 의 백엔드로 시연). 공개 배포본은 안 됩니다
       · 아래 목록에 적은 출처

     ngrok 같은 터널은 누구나 서브도메인을 만들 수 있으므로 와일드카드로 열지
     않습니다. 시연에 쓸 터널 주소는 아래에 한 줄 넣으세요(커밋은 하지 말 것).
     죽은 EC2 주소도 넣지 않습니다 — 클라우드 공인 IP 는 반납되면 남에게 다시
     배정되므로, 그 주소를 허용해 두면 토큰을 남의 서버로 보내게 됩니다.
     ──────────────────────────────────────────────────────────────── */
  var ALLOWED_SERVER_ORIGINS = [
    'https://hwaseong-api.2jang.dev',   // 홈서버 — 직접 가진 도메인이라 남에게 넘어가지 않는다
    // 'https://xxxx.ngrok-free.app'    // 예) 시연용 터널 — 'https://호스트[:포트]' 형식
  ];

  var LOOPBACK_RE = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/;
  var PRIVATE_RE = /^(10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/;

  /** 페이지 자체가 내 PC·사설망에서 열렸나 */
  function pageIsLocal() {
    try {
      return location.protocol === 'file:' ||
        LOOPBACK_RE.test(location.hostname) || PRIVATE_RE.test(location.hostname);
    } catch (e) { return false; }
  }

  function pageOrigin() {
    try { return location.origin || (location.protocol + '//' + location.host); } catch (e) { return ''; }
  }

  /** 이 주소(서버 주소 또는 API 전체 URL)를 서버로 믿어도 되는가.
      '' 와 상대 경로는 같은 원점입니다. */
  function isAllowedServer(u) {
    if (u === '' || u == null) return true;
    var o;
    try { o = new URL(String(u), (typeof location !== 'undefined' && location.href) || undefined); }
    catch (e) { return false; }
    if (o.protocol !== 'http:' && o.protocol !== 'https:') return false;
    if (o.username || o.password) return false;      // https://허용호스트@공격자 류 혼동 차단
    var origin = o.protocol + '//' + o.host;
    if (origin === pageOrigin()) return true;
    if (LOOPBACK_RE.test(o.hostname)) return true;
    if (PRIVATE_RE.test(o.hostname) && pageIsLocal()) return true;
    return ALLOWED_SERVER_ORIGINS.indexOf(origin) >= 0;
  }

  /* URL 쿼리(?server=)로 덮어쓰기. 코드를 안 고치고 시연 대상을 바꾸기 위한 것.
     값이 있으면 localStorage 에 기억하고, 빈 값(?server=)이면 지웁니다.
     우선순위: ?server=(저장된 주소) → 위의 SERVER_URL → 자동 결정.
     사용자가 명시한 주소가 하드코딩보다 우선입니다 — 예전엔 순서가 반대라
     SERVER_URL 이 채워져 있으면 ?server= 가 조용히 무시됐습니다. */
  /* 명시적으로 고정된 주소인가 — ?server= · localStorage · 위의 SERVER_URL.
     고정이면 탐색하지 않습니다. 사용자가 "이 서버를 봐라"라고 말한 것을
     탐색이 뒤집으면 안 됩니다. 단 허용 목록 밖의 주소는 고정하지 않습니다 —
     ?server= 로 온 것은 저장하지 않고, 이미 저장돼 있던 것(이 방어가 생기기
     전에 심어졌을 수 있습니다)은 지웁니다. */
  var PINNED = '';
  var REJECTED = '';
  try {
    var _q = new URLSearchParams(location.search).get('server');
    if (_q !== null) {
      if (!_q) { localStorage.removeItem('hw.serverUrl'); }
      else if (isAllowedServer(_q)) { localStorage.setItem('hw.serverUrl', _q); }
      else { REJECTED = _q; }
    }
    var _saved = localStorage.getItem('hw.serverUrl') || '';
    if (_saved && !isAllowedServer(_saved)) {
      REJECTED = REJECTED || _saved;
      localStorage.removeItem('hw.serverUrl');
      _saved = '';
    }
    PINNED = _saved || SERVER_URL || '';
  } catch (e) { PINNED = SERVER_URL || ''; }
  if (REJECTED) {
    console.warn('[config] 허용 목록에 없는 서버 주소를 무시했습니다: ' + REJECTED +
      '\n  필요한 주소라면 config.js 의 ALLOWED_SERVER_ORIGINS 에 추가하세요.');
  }

  /* 자동 결정 규칙. 후보 목록의 '' 항목이 이 값으로 바뀝니다. */
  function autoBase() {
    try {
      if (location.protocol === 'file:') return 'http://localhost:8000';
      /* 8000 이거나 포트 표기가 없으면(80/443 — 터널·배포) 백엔드가 직접
         서빙 중인 것으로 보고 같은 원점을 씁니다. 그 외(개발 서버)는 :8000. */
      if (location.port === '8000' || !location.port) return '';
      return location.protocol + '//' + location.hostname + ':8000';
    } catch (e) { return 'http://localhost:8000'; }
  }

  /* ngrok 무료 터널은 브라우저 요청 앞에 경고 페이지(HTML)를 끼워 넣어 JSON
     파싱이 깨집니다. 이 헤더가 있으면 경고 없이 통과합니다. 주소가 탐색으로
     정해지므로 고른 뒤에 다시 계산합니다. */
  function headersFor(url) {
    return /ngrok/.test(url || '') ? { 'ngrok-skip-browser-warning': 'true' } : {};
  }

  var CONFIG = {

    /* ------------------------------------------------------------------
     * [1] 서버 주소
     *   고정 주소가 있으면 그것, 없으면 일단 자동 결정값으로 시작합니다.
     *   실제 연결 대상은 CONFIG.ready() 가 후보를 두드려 정한 뒤 갈아끼웁니다.
     *   (CONFIG.url 이 호출 시점에 이 값을 읽으므로 갈아끼우면 즉시 반영됩니다.)
     * ---------------------------------------------------------------- */
    BASE_URL: PINNED || autoBase(),

    /* 후보 목록과 고정 여부 — 화면에서 상태를 보여줄 때 씁니다 */
    SERVER_URLS: SERVER_URLS,
    SERVER_PINNED: !!PINNED,
    /* 허용 목록 밖이라 무시한 ?server=(또는 저장돼 있던) 주소. 없으면 '' */
    SERVER_REJECTED: REJECTED,
    ALLOWED_SERVER_ORIGINS: ALLOWED_SERVER_ORIGINS,

    /* ------------------------------------------------------------------
     * [1-2] 추가 요청 헤더 (탐색 후 재계산됩니다)
     * ---------------------------------------------------------------- */
    EXTRA_HEADERS: headersFor(PINNED),

    /* API 경로 접두사. 백엔드 라우팅에 맞춰 바꾸세요. */
    API_PREFIX: '/api/v1',

    /* ------------------------------------------------------------------
     * [2] 인증
     *   백엔드가 토큰을 요구하면 여기에 설정합니다.
     *   getToken 은 함수여도 됩니다(로그인 후 동적으로 읽을 때).
     * ---------------------------------------------------------------- */
    AUTH: {
      enabled: false,
      header: 'Authorization',
      scheme: 'Bearer',
      getToken: function () {
        // 예) return localStorage.getItem('accessToken');
        return '';
      }
    },

    /* 요청 타임아웃(ms). AI 보고서 생성은 오래 걸리므로 따로 둡니다. */
    TIMEOUT_MS: 15000,
    TIMEOUT_MS_REPORT: 120000,

    /* ------------------------------------------------------------------
     * [3] 보고서 내보내기 방식
     *   'client' → 브라우저에서 직접 파일을 만듭니다. (서버 없이 동작, 기본값)
     *   'server' → POST {API_PREFIX}/reports/export 로 파일을 받아옵니다.
     *              한글 .hwpx 원본 포맷이 필요하면 서버 방식을 쓰세요.
     *   'auto'   → 서버를 먼저 시도하고, 실패하면 클라이언트로 폴백합니다.
     * ---------------------------------------------------------------- */
    EXPORT_MODE: 'client',

    /* ------------------------------------------------------------------
     * [4] 화면 파일 경로
     *   상단 내비게이션과 화면 간 이동 링크가 이 값을 씁니다.
     * ---------------------------------------------------------------- */
    PAGES: {
      dashboard: 'index.html',
      simulation: 'simulation.html',
      admin: 'admin.html'
    },

    /* ------------------------------------------------------------------
     * [5] 화면 표기용 메타
     * ---------------------------------------------------------------- */
    APP: {
      name: '화성시 버스 수요·공급 미스매칭 대시보드',
      /* 상단 CI 옆에 붙는 이름. 왼쪽 CI 가 이미 '화성특례시' 라고 말하므로
         여기서 '화성시' 를 되풀이하지 않습니다. 긴 이름(name)을 그대로 두면
         CI 102px 옆에 254px 가 붙어 헤더가 제목줄처럼 무거워집니다 —
         전체 제목은 본문의 h1 이 이미 지고 있습니다. */
      navName: '버스 수요·공급 분석',
      shortName: 'HWASEONG BUS GAP',
      org: '화성특례시',
      dept: '교통정책과'
    },

    /* ------------------------------------------------------------------
     * [6] 격자 정의 (참고용 문서)
     *   ⚠️ 실값의 단일 출처는 백엔드 GET /meta 의 meta.grid 입니다.
     *   지도·범례·부제가 전부 meta.grid.sizeMeters/cellCount 를 쓰므로
     *   격자를 세분화(예: 500m)해도 프론트 코드는 고칠 것이 없습니다.
     *   아래 값은 런타임에 참조되지 않는 기록용입니다.
     * ---------------------------------------------------------------- */
    GRID: {
      analysisSizeMeters: 1000,   // 1km 배포판 기준 기록 — 실값은 /meta
      analysisCellCount: 786
    },

    /* ------------------------------------------------------------------
     * [7] 카카오맵 배경 (선택)
     *   지도 카드의 SVG 뒤에 실제 카카오맵을 깔아, 확대하면 건물·지명이
     *   보이게 합니다. 키가 비어 있거나 SDK 로드에 실패하면 자동으로
     *   지금의 SVG 단독 지도로 돌아갑니다(map.js 참고).
     *
     *   ⚠️ 로컬 테스트 전용 키입니다. 카카오는 계정당 첫 번째로 활성화한
     *      앱에만 무료 쿼터를 주기 때문에, 이미 무료 쿼터를 받은 다른 개인
     *      프로젝트("오고 있어?")의 키를 빌려 쓰고 있습니다 — 그 앱의 콘솔에
     *      이 도메인(localhost:8000)을 허용 도메인으로 등록해 뒀습니다.
     *      프론트를 공개 저장소에 커밋하면 이 키도 같이 공개되니, 그 전에
     *      화성 프로젝트 전용 앱을 새로 만들어 결제수단을 연결하거나
     *      (지도 SDK 는 0.1원/건으로 저렴합니다), 아래 jsKey 를 비워
     *      지금의 SVG 전용 지도로 되돌리세요.
     * ---------------------------------------------------------------- */
    KAKAO: {
      enabled: true,
      jsKey: '70b0a9642cb9a174f2946debfde84cb0'
    },

    /* ------------------------------------------------------------------
     * [8] 시뮬레이션 단가
     *   confirmed:false 인 항목이 하나라도 있으면 화면과 보고서에 "가정값"
     *   표시가 자동으로 붙습니다(costIsAssumed).
     *
     *   basis 가 비용의 성격을 나타냅니다. 이게 다르면 그냥 비교하면 안 됩니다.
     *     'capital'   1회성 자본비. lifeYears 로 나눠야 연간 비용이 됩니다.
     *     'operating' 연간 운영비. 매년 발생하므로 나누면 안 됩니다.
     *
     *   2026-08-14 공개자료 대조 — 세 값 모두 처음에는 시연용 가정값이었는데,
     *   공식 자료를 찾아 맞춰 본 결과 둘은 실측과 10% 안쪽으로 들어와
     *   confirmed:true 로 올렸습니다. 근거는 각 항목의 source 에 적었습니다.
     *   나머지 하나(정류장)는 근거를 절반만 찾아 false 로 남깁니다 —
     *   "못 찾았다"를 "확정했다"로 바꾸지 않습니다.
     * ---------------------------------------------------------------- */
    COST: {
      stop: {
        krw: 42000000, basis: 'capital', lifeYears: 10,
        annualMaintenanceKrw: 1000000,
        label: '정류장 신설 1개소',
        /* 구성요소 중 정보안내기(BIT)만 공개 단가를 찾았습니다 —
           독립형 1,600만 원 · 알뜰형(표지판 일체형) 500만 원(서울시 2016).
           승차대 구조물 단가는 지자체 설계내역서 안에만 있어 공개자료에
           없습니다. 참고로 부대공사비를 뺀 스마트쉼터가 성동구 기준
           소형 6,500만 원 · 중형 1억 원(2024)이라, 이 값(4,200만 원)은
           BIT 1,600만 + 승차대로 보면 그 아래에 놓이는 범위입니다. */
        note: '승차대·정보안내기 설치비. 유지관리비는 별도 연 100만 원 가정.',
        source: '일부 확인 — BIT 1,600만 원(서울시 2016)만 공개단가, ' +
                '승차대 구조물은 미확인',
        confirmed: false
      },
      drt: {
        krw: 180000000, basis: 'operating', lifeYears: 1,
        label: '똑버스 1대 연간 운영비',
        /* 경기교통공사 표준운송원가(대당 1일) × 365 로 대조:
             경기도 2023년 기준원가 526,301원 → 연 1억 9,210만 원
             수원시 2024년 원가(안) 560,428원 → 연 2억   456만 원
           이 값(1억 8,000만 원)은 둘보다 6~12% 낮아 보수적입니다.
           ※ 표준운송원가에는 차량 감가상각비가 들어 있는데 아래 note 는
             차량 구매비를 뺐다고 적고 있어, 그만큼 우리가 더 좁게 잡은 셈입니다. */
        note: '기사 인건비·연료·정비·관제 포함 가정. 차량 구매비는 미포함.',
        source: '경기교통공사 표준운송원가 대조 — 경기도 \'23년 기준 526,301원/일·대, ' +
                '수원시 \'24년 560,428원/일·대 (수원시정연구원 정책연구 표3-12)',
        confirmed: true
      },
      freq: {
        krw: 95000000, basis: 'operating', lifeYears: 1,
        label: '배차 증편 (노선 1개 · 1일 4회) 연간',
        /* 화성시 실측으로 대조했습니다 — 시 마을버스 345대의 연간 총 운송원가가
           322억 원이므로 대당 연 9,333만 원입니다. 이 값과 1.8% 차이입니다.
           ⚠️ 전제: '1일 4회 증편'을 차량 1대 추가 투입에 준하는 것으로 봅니다.
             기존 차량의 배차 간격만 조이는 경우라면 이 값은 과대 추정입니다.
             첨두시간대 증편은 그 시간에 차량·기사가 따로 붙어야 해서 사실상
             1대에 준한다고 보고 이 기준을 씁니다. */
        note: '운전기사 추가 인건비와 연료비 가정. 차량 1대 추가 투입에 준하는 규모.',
        source: '화성시 실측 대조 — 마을버스 345대 연간 운송원가 322억 원 ' +
                '= 대당 연 9,333만 원 (경기신문 2025, 2024-01 기준)',
        confirmed: true
      },
      defaultBudget: 3000000000,  // 기본 예산 한도 30억 원

      /* 추천 순위를 매길 때 무엇을 '비용'으로 볼 것인가.
       *
       *   'total'  — 총사업비 (기본값)
       *   'annual' — 연환산 비용 (자본비는 lifeYears 로 나눔)
       *
       * 총사업비를 기본으로 두는 이유:
       *   ① 예산 한도(defaultBudget)와 화면 입력칸이 모두 총액입니다.
       *      순위만 연환산으로 매기면 재는 자와 자르는 자가 달라집니다.
       *   ② 공무원이 실제로 묻는 것은 "이번 예산 30억으로 무엇을 살 수 있나"입니다.
       *   ③ 내용연수 가정이 필요 없습니다. 가정이 하나 줄면 반박 지점도 하나 줍니다.
       *
       * 한계 — 총사업비는 1년차 관점입니다. 똑버스·증편은 이듬해에도 같은 돈이
       * 다시 들어가지만 정류장은 한 번뿐입니다. 다년도 사업비로 비교하려면
       * 'annual' 로 바꾸고 COST[].lifeYears 를 실제 값으로 채우세요.
       * 기준별 결과 차이는 docs/API.md §2.1 에 기록해 두었습니다. */
      compareBasis: 'total'
    }
  };

  /* ------------------------------------------------------------------
   * 단가 조회 헬퍼
   *   COST 항목이 객체가 되면서, 금액만 필요한 곳에서 쓰라고 만든 함수입니다.
   * ---------------------------------------------------------------- */
  CONFIG.costKrw = function (type) {
    var c = CONFIG.COST[type];
    return (c && typeof c.krw === 'number') ? c.krw : 0;
  };
  CONFIG.costMeta = function (type) {
    return CONFIG.COST[type] || null;
  };
  /** 단가 중 하나라도 미확정이면 true — 화면에 "가정값" 표시를 붙입니다 */
  CONFIG.costIsAssumed = function () {
    return ['stop', 'drt', 'freq'].some(function (t) {
      var c = CONFIG.COST[t];
      return c && c.confirmed === false;
    });
  };

  /* 서버 허용 판정 — api.js 가 관리자 토큰을 붙이기 전에 요청 URL 로 다시 묻습니다 */
  CONFIG.isAllowedServer = isAllowedServer;

  /* API 전체 URL 조합 */
  CONFIG.url = function (path) {
    var base = (CONFIG.BASE_URL || '').replace(/\/+$/, '');
    var pre = (CONFIG.API_PREFIX || '').replace(/\/+$/, '');
    var p = path.charAt(0) === '/' ? path : '/' + path;
    return base + pre + p;
  };

  /* ====================================================================
   * 서버 후보 탐색 — 위에서부터 두드려 먼저 응답하는 곳에 붙습니다.
   *
   *   CONFIG.ready()      → Promise<선택된 주소>. api.js 가 첫 호출 전에 기다립니다.
   *   CONFIG.useServer(u) → 탐색을 건너뛰고 u 로 고정 (도구·테스트용)
   *
   * 판정은 "200 이 왔다"로는 부족합니다. 정적 호스팅은 없는 경로에도 index.html
   * 을 200 으로 돌려주는 일이 흔해서, 그걸 서버로 착각하면 그 뒤 모든 호출이
   * 이상한 데로 나갑니다. 그래서 **우리 meta 응답의 모양까지** 확인합니다.
   * ================================================================== */
  var PROBE_PATH = '/meta';        // API_PREFIX 뒤에 붙습니다
  var PROBE_TIMEOUT_MS = 2500;     // 죽은 후보에서 오래 붙들리지 않게

  function probe(base) {
    var pre = (CONFIG.API_PREFIX || '').replace(/\/+$/, '');
    var url = (base || '').replace(/\/+$/, '') + pre + PROBE_PATH;
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, PROBE_TIMEOUT_MS) : null;
    return fetch(url, {
      headers: headersFor(base),
      signal: ctrl ? ctrl.signal : undefined,
      credentials: 'same-origin'
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (j) {
      /* 우리 백엔드가 맞는지 — meta 는 반드시 periods 배열을 답니다 */
      if (!j || !Array.isArray(j.periods)) throw new Error('meta 모양이 아님');
      return base;
    })['catch'](function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  var _ready = null;

  /** 탐색을 건너뛰고 주소를 고정합니다(도구·테스트). */
  CONFIG.useServer = function (url) {
    CONFIG.BASE_URL = url || '';
    CONFIG.EXTRA_HEADERS = headersFor(url);
    CONFIG.SERVER_PINNED = true;
    _ready = Promise.resolve(CONFIG.BASE_URL);
    return _ready;
  };

  /** 후보를 순서대로 두드려 첫 성공에 붙습니다. 여러 번 불러도 한 번만 돕니다. */
  CONFIG.ready = function () {
    if (_ready) return _ready;

    /* 고정 주소가 있거나 fetch 가 없으면 탐색하지 않습니다 */
    if (CONFIG.SERVER_PINNED || typeof fetch !== 'function') {
      _ready = Promise.resolve(CONFIG.BASE_URL);
      return _ready;
    }

    /* '' 는 자동 결정값으로 바꾸고, 같은 주소가 겹치면 한 번만 둡니다.
       공개 배포본(Pages)에서는 localhost 후보를 두드리지 않습니다 — 최신 Chrome 은
       공개 사이트가 localhost 를 부르면 "로컬 네트워크 접근 허용" 권한 창을 띄워
       방문자에게 그 창부터 보이게 됩니다. */
    var pageLocal = pageIsLocal();
    var seen = {}, list = [];
    for (var i = 0; i < SERVER_URLS.length; i++) {
      var u = SERVER_URLS[i] === '' ? autoBase() : SERVER_URLS[i];
      if (!pageLocal && /^https?:\/\/(localhost|127\.)/.test(u)) continue;
      if (seen[u] === undefined) { seen[u] = 1; list.push(u); }
    }

    var tried = [];
    _ready = list.reduce(function (chain, base) {
      return chain['catch'](function () {
        return probe(base)['catch'](function (e) {
          tried.push((base || '(같은 원점)') + ' — ' + (e && e.message || e));
          throw e;
        });
      });
    }, Promise.reject())
      .then(function (base) {
        CONFIG.BASE_URL = base;
        CONFIG.EXTRA_HEADERS = headersFor(base);
        if (tried.length) {
          /* 어디를 건너뛰고 어디에 붙었는지 남깁니다 — 붙긴 붙었는데 엉뚱한
             서버인 상황을 콘솔만 보고도 알 수 있어야 합니다. */
          console.info('[config] 서버 후보 ' + tried.length + '곳 실패 후 연결: ' +
            (base || '(같은 원점)') + '\n  건너뜀: ' + tried.join('\n         '));
        }
        return base;
      })['catch'](function () {
        CONFIG.BASE_URL = list[0];
        CONFIG.EXTRA_HEADERS = headersFor(list[0]);
        /* 전부 실패 — 녹화본(archive/)이 있으면 보관판으로 뜹니다. 녹화본도
           없으면 첫 후보를 그대로 두어 api.js 가 평소의 "서버에 연결하지
           못했습니다" 오류를 내게 합니다(조용히 삼키는 것보다 낫습니다). */
        return fetch(CONFIG.ARCHIVE_DIR + 'manifest.json').then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        }).then(function (m) {
          CONFIG.ARCHIVE = m;
          console.info('[config] 서버 없음 — 보관판(녹화본 ' + m.recordedAt + ')으로 띄웁니다.');
          showArchiveBanner(m);
          return CONFIG.BASE_URL;
        })['catch'](function () {
          console.warn('[config] 서버 후보를 모두 두드렸지만 응답이 없습니다.\n  ' +
            tried.join('\n  '));
          return CONFIG.BASE_URL;
        });
      });
    return _ready;
  };

  /* 보관판(서버 없이 녹화본 재생) — api.js 가 CONFIG.ARCHIVE 를 보고 archive/
     파일을 읽습니다. 녹화는 tools/record-archive.py. */
  CONFIG.ARCHIVE = null;
  CONFIG.ARCHIVE_DIR = 'archive/';

  function showArchiveBanner(m) {
    function put() {
      if (document.getElementById('archiveBanner')) return;
      var b = document.createElement('div');
      b.id = 'archiveBanner';
      b.className = 'archive-banner';
      b.setAttribute('role', 'note');
      b.innerHTML = '<b>포트폴리오 보관판</b> 실서버를 내린 뒤 녹화해 둔 응답으로 보여 드립니다' +
        (m.recordedAt ? ' (' + m.recordedAt.slice(0, 10) + ' 녹화)' : '') +
        '. 지도·분석·AI 추천안·보고서 예시는 그대로 볼 수 있고, ' +
        '직접 고친 배치의 재계산·AI 도우미·저장은 꺼져 있습니다.';
      document.body.insertBefore(b, document.body.firstChild);
    }
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
  }

  global.HW = global.HW || {};
  global.HW.CONFIG = CONFIG;
})(window);
