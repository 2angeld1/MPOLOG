import { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Download } from 'lucide-react';

interface QrCodeBoxProps {
  value: string;
  size?: number;
  fileName?: string;
  showDownload?: boolean;
  label?: string;
}

export function QrCodeBox({
  value,
  size = 180,
  fileName = 'qr-code',
  showDownload = true,
  label
}: QrCodeBoxProps) {
  const wrapRef = useRef<HTMLDivElement>(null);

  const handleDownload = () => {
    const canvas = wrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={wrapRef}
        className="bg-white p-3 rounded-2xl shadow-md border border-slate-200 inline-flex items-center justify-center"
      >
        <QRCodeCanvas value={value} size={size} level="M" includeMargin />
      </div>
      {label && <span className="text-xs font-mono text-slate-400">{label}</span>}
      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          className="no-print inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Descargar QR
        </button>
      )}
    </div>
  );
}
