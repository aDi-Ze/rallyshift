import QRCode from "qrcode";
import { useEffect, useState } from "react";
export function QR({ id }: { id: string }) {
  const [done, copied] = useState(false);
  const [src, set] = useState("");
  const href = location.origin + "/controller#" + id;
  useEffect(() => {
    QRCode.toDataURL(href, {
      width: 360,
      margin: 4,
    }).then(set);
  }, [href]);
  return src ? (
    <><img className="qr" src={src} alt="Scan to connect paddle" />
    <a href={href} className="pair-link" onClick={async e => {
      e.preventDefault();
      try { await navigator.clipboard.writeText(href); copied(true); setTimeout(() => copied(false), 2000); }
      catch { prompt("Private phone link", href); }
    }}>{done ? "Phone link copied" : "Copy phone link"}</a></>
  ) : null;
}
