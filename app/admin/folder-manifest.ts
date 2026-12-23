// 등록.json inside a dropped folder describes the whole project: text, photos, pins and products.
// Only photos listed there are uploaded, so product captures and memos can sit in the same folder.
export type FolderFile = { file: File; path: string };
export type ManifestSpot = {
  x: number; y: number; name: string; brand: string; price: string; description: string; url: string;
};
export type ManifestImage = { file: File; name: string; hotspots: ManifestSpot[] };
export type FolderProject = {
  title: string; subtitle: string; categoryId: string; eyebrow: string; videoUrl: string; images: ManifestImage[];
};
type Result = { project: FolderProject; errors: [] } | { project: null; errors: string[] };

export const MANIFEST_NAME = '등록.json';
const normal = (value: string) => value.normalize('NFC').replace(/\\/g, '/').toLowerCase();
const baseName = (path: string) => normal(path).split('/').pop() || '';
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const findManifest = (files: FolderFile[]) => files.filter(item => baseName(item.path) === MANIFEST_NAME);

function isWebUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.');
  } catch {
    return false;
  }
}

export function parseManifest(
  raw: string,
  files: FolderFile[],
  categories: { id: string; name: string }[],
  normalizeVideo: (value: string) => string | null,
): Result {
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return { project: null, errors: [`${MANIFEST_NAME} 파일의 형식이 깨져 읽을 수 없습니다.`] };
  }
  if (!isRecord(data)) return { project: null, errors: [`${MANIFEST_NAME} 파일의 내용이 올바르지 않습니다.`] };

  const errors: string[] = [];
  const title = text(data.title);
  if (!title) errors.push('제목이 없습니다.');
  const categoryName = text(data.category);
  const category = categories.find(item => item.name.trim() === categoryName);
  if (!category) {
    errors.push(`카테고리 “${categoryName || '없음'}”이(가) 룸뷰에 없습니다. (사용 가능: ${categories.map(item => item.name).join(', ')})`);
  }
  const videoUrl = normalizeVideo(text(data.videoUrl));
  if (videoUrl === null) errors.push('유튜브 링크 형식이 올바르지 않습니다.');

  const listed = Array.isArray(data.images) ? data.images : [];
  if (!listed.length) errors.push('등록할 사진이 적혀 있지 않습니다.');
  const used = new Set<File>();
  const images = listed.flatMap((entry: unknown, index): ManifestImage[] => {
    const image = isRecord(entry) ? entry : {};
    const wanted = text(image.file);
    const label = wanted || `${index + 1}번째 사진`;
    const matches = wanted ? files.filter(item => wanted.includes('/') || wanted.includes('\\')
      ? `/${normal(item.path)}`.endsWith(`/${normal(wanted)}`)
      : baseName(item.path) === normal(wanted)) : [];
    if (matches.length !== 1) {
      errors.push(matches.length ? `${label}: 같은 이름의 사진이 여러 개입니다.` : `${label}: 폴더에 사진이 없습니다.`);
    } else if (!/\.(jpe?g|png|webp)$/i.test(matches[0].file.name)) {
      errors.push(`${label}: JPG, PNG, WEBP 사진만 등록할 수 있습니다.`);
    } else if (used.has(matches[0].file)) {
      errors.push(`${label}: 같은 사진이 두 번 적혀 있습니다.`);
    }
    if (image.hotspots !== undefined && !Array.isArray(image.hotspots)) errors.push(`${label}: 핀 목록이 올바르지 않습니다.`);
    const hotspots = (Array.isArray(image.hotspots) ? image.hotspots : []).map((value: unknown, spotIndex): ManifestSpot => {
      const spot = isRecord(value) ? value : {};
      const name = text(spot.name), url = text(spot.url), where = `${label} ${spotIndex + 1}번 핀`;
      const { x, y } = spot;
      const inside = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= 100;
      if (!name) errors.push(`${where}: 제품명이 없습니다.`);
      if (!isWebUrl(url)) errors.push(`${where}${name ? ` (${name})` : ''}: 구매 링크가 올바르지 않습니다.`);
      if (!inside(x) || !inside(y)) errors.push(`${where}: 위치는 0부터 100 사이여야 합니다.`);
      return {
        x: inside(x) ? x : 0, y: inside(y) ? y : 0, name, url,
        brand: text(spot.brand), price: text(spot.price), description: text(spot.description),
      };
    });
    if (matches.length !== 1) return [];
    used.add(matches[0].file);
    return [{ file: matches[0].file, name: text(image.name), hotspots }];
  });

  if (errors.length || !category || videoUrl === null) return { project: null, errors };
  return {
    project: {
      title, subtitle: text(data.subtitle), categoryId: category.id,
      eyebrow: text(data.tag) || 'CURATED SPACE', videoUrl, images,
    },
    errors: [],
  };
}
