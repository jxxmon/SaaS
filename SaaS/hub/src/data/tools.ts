// Central source of truth for tool metadata
// Register new tools here to include them in the home page, routing, and SEO

export interface Tool {
  id: string;
  name: {
    ko: string;
    ja: string;
    en: string;
  };
  description: {
    ko: string;
    ja: string;
    en: string;
  };
  category: 'text' | 'image' | 'pdf' | 'converter' | 'developer' | 'seo';
  path: string; // Route path: /tools/[toolId]
  icon: string; // Icon name or URL
  color: string; // Card background color
  requiresWorker: boolean; // Whether a worker container is required
  workerEndpoint?: string; // Worker API endpoint, used when requiresWorker is true
  port?: number; // Worker container port
  tags: string[]; // Search tags
  seoKeywords: {
    ko: string[];
    ja: string[];
  };
  createdAt: string; // Date the tool was added (YYYY-MM-DD)
  featured: boolean; // Whether the tool is featured on the home page
}

// Tool catalog
export const tools: Tool[] = [
  {
    id: 'text-counter',
    name: {
      ko: '텍스트 카운터',
      ja: 'テキストカウンター',
      en: 'Text Counter'
    },
    description: {
      ko: '텍스트의 글자수, 단어수, 줄수를 실시간으로 계산합니다',
      ja: 'テキストの文字数、単語数、行数をリアルタイムで計算します',
      en: 'Real-time text character, word, and line counter'
    },
    category: 'text',
    path: '/tools/text-counter',
    icon: '📝',
    color: 'bg-blue-50',
    requiresWorker: false,
    tags: ['텍스트', '카운터', '분석', 'text', 'counter', 'analysis'],
    seoKeywords: {
      ko: ['텍스트 카운터', '글자수 세기', '단어수 계산', '텍스트 분석'],
      ja: ['テキストカウンター', '文字数カウント', '単語数計算', 'テキスト分析']
    },
    createdAt: '2025-03-01',
    featured: true
  },
  {
    id: 'pdf-merger',
    name: {
      ko: 'PDF 병합기',
      ja: 'PDFマージャー',
      en: 'PDF Merger'
    },
    description: {
      ko: '여러 PDF 파일을 하나로 병합합니다',
      ja: '複数のPDFファイルを1つに結合します',
      en: 'Merge multiple PDF files into one'
    },
    category: 'pdf',
    path: '/tools/pdf-merger',
    icon: '📄',
    color: 'bg-red-50',
    requiresWorker: true,
    workerEndpoint: '/api/workers/pdf-merger',
    port: 5001,
    tags: ['PDF', '병합', '변환', 'pdf', 'merge', 'converter'],
    seoKeywords: {
      ko: ['PDF 병합', 'PDF 합치기', 'PDF 변환', '문서 처리'],
      ja: ['PDF結合', 'PDFマージ', 'PDF変換', 'ドキュメント処理']
    },
    createdAt: '2025-03-02',
    featured: true
  },
  {
    id: 'image-compressor',
    name: {
      ko: '이미지 압축기',
      ja: '画像圧縮ツール',
      en: 'Image Compressor'
    },
    description: {
      ko: '이미지 파일을 압축하여 용량을 줄입니다',
      ja: '画像ファイルを圧縮して容量を削減します',
      en: 'Compress image files to reduce file size'
    },
    category: 'image',
    path: '/tools/image-compressor',
    icon: '🖼️',
    color: 'bg-green-50',
    requiresWorker: true,
    workerEndpoint: '/api/workers/image-compressor',
    port: 5002,
    tags: ['이미지', '압축', '최적화', 'image', 'compress', 'optimize'],
    seoKeywords: {
      ko: ['이미지 압축', '사진 용량 줄이기', '웹 이미지 최적화'],
      ja: ['画像圧縮', '写真容量削減', 'Web画像最適化']
    },
    createdAt: '2025-03-03',
    featured: true
  },
  {
    id: 'json-formatter',
    name: {
      ko: 'JSON 포맷터',
      ja: 'JSONフォーマッター',
      en: 'JSON Formatter'
    },
    description: {
      ko: 'JSON 데이터를 보기 좋게 정렬하고 검증합니다',
      ja: 'JSONデータを見やすく整列し検証します',
      en: 'Format and validate JSON data beautifully'
    },
    category: 'developer',
    path: '/tools/json-formatter',
    icon: '{}',
    color: 'bg-purple-50',
    requiresWorker: false,
    tags: ['JSON', '포맷터', '개발자', 'json', 'formatter', 'developer'],
    seoKeywords: {
      ko: ['JSON 포맷터', 'JSON 정렬', 'JSON 검증', '개발자 도구'],
      ja: ['JSONフォーマッター', 'JSON整列', 'JSON検証', '開発者ツール']
    },
    createdAt: '2025-03-04',
    featured: false
  },
  {
    id: 'url-encoder',
    name: {
      ko: 'URL 인코더',
      ja: 'URLエンコーダー',
      en: 'URL Encoder'
    },
    description: {
      ko: 'URL을 인코딩/디코딩합니다',
      ja: 'URLをエンコード/デコードします',
      en: 'Encode and decode URLs'
    },
    category: 'developer',
    path: '/tools/url-encoder',
    icon: '🔗',
    color: 'bg-yellow-50',
    requiresWorker: false,
    tags: ['URL', '인코더', '디코더', 'url', 'encoder', 'decoder'],
    seoKeywords: {
      ko: ['URL 인코더', 'URL 디코더', '퍼센트 인코딩', '웹 개발'],
      ja: ['URLエンコーダー', 'URLデコーダー', 'パーセントエンコーディング', 'Web開発']
    },
    createdAt: '2025-03-05',
    featured: false
  }
];

// Get tools by category
export function getToolsByCategory(category: Tool['category']): Tool[] {
  return tools.filter(tool => tool.category === category);
}

// Get featured tools
export function getFeaturedTools(): Tool[] {
  return tools.filter(tool => tool.featured);
}

// Get a tool by ID
export function getToolById(id: string): Tool | undefined {
  return tools.find(tool => tool.id === id);
}

// Search tools
export function searchTools(query: string, lang: 'ko' | 'ja' | 'en'): Tool[] {
  const lowerQuery = query.toLowerCase();
  return tools.filter(tool => 
    tool.name[lang].toLowerCase().includes(lowerQuery) ||
    tool.description[lang].toLowerCase().includes(lowerQuery) ||
    tool.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
  );
}
