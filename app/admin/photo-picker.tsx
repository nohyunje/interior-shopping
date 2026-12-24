'use client';

import { useEffect, useRef } from 'react';
import { Star, X } from 'lucide-react';

export type Photo = { id: string; file: File };

const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

// New photos go behind the ones already picked; picking the same file again changes nothing.
export function addPhotos(current: Photo[], files: File[]): Photo[] {
  const next = [...current];
  for (const file of files) if (!next.some(photo => sameFile(photo.file, file))) next.push({ id: crypto.randomUUID(), file });
  return next;
}

// The first photo of a project is its main image, so the chosen one moves to the front and the rest keep their order.
export function mainFirst(photos: Photo[], mainId: string): Photo[] {
  const main = photos.find(photo => photo.id === mainId);
  return main ? [main, ...photos.filter(photo => photo !== main)] : photos;
}

function Thumbnail({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={image} alt="" />;
}

export default function PhotoPicker({ photos, mainId, disabled, choose, remove }: {
  photos: Photo[]; mainId: string; disabled: boolean; choose: (id: string) => void; remove: (id: string) => void;
}) {
  const main = photos.some(photo => photo.id === mainId) ? mainId : photos[0]?.id;
  return <div className="photo-picker">
    <p>{photos.length > 1 ? '메인으로 쓸 사진을 누르세요. 나머지는 올린 순서대로 들어갑니다.' : '사진을 더 넣으면 뒤에 이어서 쌓입니다.'}</p>
    <ol>{photos.map((photo, index) => <li key={photo.id} className={photo.id === main ? 'main' : ''}>
      <button type="button" className="photo-choose" disabled={disabled} aria-pressed={photo.id === main}
        aria-label={`${index + 1}번째 사진 ${photo.file.name} 메인으로 쓰기`} onClick={() => choose(photo.id)}>
        <Thumbnail file={photo.file} />
        <span>{index + 1}</span>
        {photo.id === main && <em><Star aria-hidden />메인</em>}
      </button>
      <button type="button" className="photo-remove" disabled={disabled} aria-label={`${index + 1}번째 사진 빼기`} onClick={() => remove(photo.id)}><X /></button>
      <small title={photo.file.name}>{photo.file.name}</small>
    </li>)}</ol>
  </div>;
}
