import { Maximize2 } from 'lucide-react';
import { useState } from 'react';
import { JetBotComponentSpec } from '../types/jetbot';

interface ComponentPhotoCardProps {
  component: JetBotComponentSpec;
  onExpandPhoto?: (component: JetBotComponentSpec) => void;
}

export function ComponentPhotoCard({ component, onExpandPhoto }: ComponentPhotoCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="relative rounded-lg border border-slate-700/80 bg-[#0b1017] overflow-hidden aspect-[4/3] w-full">
        {!imgFailed ? (
          <img
            src={component.imageUrl}
            alt={`Ảnh thực tế bộ phận ${component.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-slate-400">
            {component.name}
          </div>
        )}

        {onExpandPhoto && !imgFailed && (
          <button
            type="button"
            onClick={() => onExpandPhoto(component)}
            title="Phóng to ảnh thực tế"
            aria-label={`Phóng to ảnh ${component.name}`}
            className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0b1017]/90 border border-slate-700 text-[11px] font-medium text-slate-100 hover:text-[#76b900] hover:border-[#76b900] transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" aria-hidden="true" />
            <span>Phóng to</span>
          </button>
        )}
      </div>
      <p className="text-[11px] text-slate-400 leading-snug">{component.photoCaption}</p>
    </div>
  );
}
