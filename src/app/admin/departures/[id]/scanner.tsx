"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { X, ImagePlus } from "lucide-react";

async function read(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, 1100 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { default: decode } = await import("jsqr");
  return decode(data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" })?.data;
}
export default function Scanner({ close, found }: { close: () => void; found: (code: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    camera = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState(""),
    [busy, setBusy] = useState(false);
  const onScan = useEffectEvent(found);
  useEffect(() => {
    const modal = dialog.current!,
      video = camera.current!;
    let stream: MediaStream | undefined,
      timer: number | undefined,
      stopped = false;
    function stop() {
      stream?.getTracks().forEach((t) => t.stop());
    }
    async function scan() {
      if (stopped) return;
      try {
        if (video.readyState >= 2 && !document.hidden) {
          const code = await read(video, video.videoWidth, video.videoHeight);
          if (stopped) return;
          if (code) {
            onScan(code);
            return;
          }
        }
        timer = window.setTimeout(scan, 350);
      } catch {
        stop();
        setProblem("Camera scan failed. Try a photo or search manually.");
      }
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) {
          stop();
          return;
        }
        video.srcObject = stream;
        await video.play();
        await scan();
      } catch {
        stop();
        if (!stopped) setProblem("Camera unavailable. Allow camera access or choose a photo.");
      }
    }
    modal.showModal();
    void start();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stop();
      video.srcObject = null;
      modal.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label="Scan voucher"
      className="m-auto w-[calc(100%-2rem)] max-w-md space-y-4 rounded-2xl bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/60"
    >
      <header className="flex items-center justify-between">
        <strong>Scan voucher</strong>
        <button className="p-2" onClick={close} aria-label="Close scanner">
          <X size={20} />
        </button>
      </header>
      <p className="text-sm">
        Center the voucher QR code in the camera. Select each passenger after scanning.
      </p>
      <video
        ref={camera}
        autoPlay
        muted
        playsInline
        className="aspect-square max-h-[45dvh] w-full rounded-xl bg-black object-contain"
      />
      {problem && (
        <p role="alert" className="text-sm text-amber-800">
          {problem}
        </p>
      )}
      <label className="relative flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium focus-within:ring-2">
        <ImagePlus size={18} />
        {busy ? "Reading…" : "Choose a QR photo"}
        <input
          type="file"
          aria-label="Choose a QR photo"
          accept="image/*"
          disabled={busy}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            try {
              if (file.size > 15000000) throw Error();
              const image = await createImageBitmap(file);
              try {
                const code = await read(image, image.width, image.height);
                if (!code) throw Error();
                if (dialog.current?.open) found(code);
              } finally {
                image.close();
              }
            } catch {
              setProblem("No readable QR code. Try a closer photo or search by booking reference.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <p className="text-xs text-muted-foreground">Images stay on this device.</p>
    </dialog>
  );
}
