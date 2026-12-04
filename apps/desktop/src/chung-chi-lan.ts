import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ChungChiTlsLan {
  keyPem: string;
  certPem: string;
}

// --- Bộ mã hóa ASN.1 DER tối giản cho chứng chỉ X.509 v3 (RFC 5280) ---

function derLength(len: number): Buffer {
  if (len < 128) return Buffer.from([len]);
  const bytes: number[] = [];
  let n = len;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLength(content.length), content]);
}

function derSequence(items: Buffer[]): Buffer {
  return derTag(0x30, Buffer.concat(items));
}

function derSet(items: Buffer[]): Buffer {
  return derTag(0x31, Buffer.concat(items));
}

function derInteger(buf: Buffer): Buffer {
  let b = buf;
  while (b.length > 1 && b[0] === 0 && (b[1] & 0x80) === 0) {
    b = b.subarray(1);
  }
  if (b[0] & 0x80) {
    b = Buffer.concat([Buffer.from([0x00]), b]);
  }
  return derTag(0x02, b);
}

function derBitString(buf: Buffer): Buffer {
  return derTag(0x03, Buffer.concat([Buffer.from([0x00]), buf]));
}

function derOctetString(buf: Buffer): Buffer {
  return derTag(0x04, buf);
}

function derNull(): Buffer {
  return Buffer.from([0x05, 0x00]);
}

function derOid(oid: string): Buffer {
  const parts = oid.split('.').map((p) => Number(p));
  const out: number[] = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let val = parts[i];
    const tmp: number[] = [val & 0x7f];
    val >>= 7;
    while (val > 0) {
      tmp.unshift((val & 0x7f) | 0x80);
      val >>= 7;
    }
    out.push(...tmp);
  }
  return derTag(0x06, Buffer.from(out));
}

function derUtf8String(text: string): Buffer {
  return derTag(0x0c, Buffer.from(text, 'utf8'));
}

function derGeneralizedTime(date: Date): Buffer {
  const pad = (n: number) => String(n).padStart(2, '0');
  const s =
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
  return derTag(0x18, Buffer.from(s, 'ascii'));
}

function derExplicit(tagNum: number, content: Buffer): Buffer {
  return derTag(0xa0 | tagNum, content);
}

function ipv4ToBytes(ip: string): Buffer | null {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return Buffer.from(parts);
}

function taoChungChiTuKyX509(ipLan: string): ChungChiTlsLan {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });

  const spkiDer = publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
  const keyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;

  // sha256WithRSAEncryption OID: 1.2.840.113549.1.1.11
  const algSha256Rsa = derSequence([derOid('1.2.840.113549.1.1.11'), derNull()]);

  // CN=KeyMart LAN Scanner
  const nameCn = derSequence([
    derSet([derSequence([derOid('2.5.4.3'), derUtf8String('KeyMart LAN Scanner')])]),
  ]);

  const now = new Date();
  const notBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const notAfter = new Date(now.getTime() + 10 * 365 * 24 * 60 * 60 * 1000);
  const validity = derSequence([derGeneralizedTime(notBefore), derGeneralizedTime(notAfter)]);

  // SubjectAltName extension (OID 2.5.29.17): DNS:localhost + IP:127.0.0.1 + IP:<ipLan>
  const sanEntries: Buffer[] = [
    derTag(0x82, Buffer.from('localhost', 'ascii')),
    derTag(0x87, Buffer.from([127, 0, 0, 1])),
  ];
  const ipBytes = ipv4ToBytes(ipLan);
  if (ipBytes && ipLan !== '127.0.0.1') {
    sanEntries.push(derTag(0x87, ipBytes));
  }
  const sanExt = derSequence([
    derOid('2.5.29.17'),
    derOctetString(derSequence(sanEntries)),
  ]);

  const serial = crypto.randomBytes(16);
  serial[0] &= 0x7f; // Đảm bảo số dương

  const tbsCertificate = derSequence([
    derExplicit(0, derInteger(Buffer.from([0x02]))), // Version 3
    derInteger(serial),
    algSha256Rsa,
    nameCn, // Issuer
    validity,
    nameCn, // Subject
    spkiDer,
    derExplicit(3, derSequence([sanExt])),
  ]);

  const signature = crypto.sign('sha256', tbsCertificate, privateKey);
  const certDer = derSequence([tbsCertificate, algSha256Rsa, derBitString(signature)]);
  const b64 = certDer.toString('base64').match(/.{1,64}/g)?.join('\n') || '';
  const certPem = `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----\n`;

  return { keyPem, certPem };
}

/**
 * Đọc hoặc tự sinh chứng chỉ HTTPS tự ký cho máy chủ quét LAN (lưu cache theo IP để không bị đổi mỗi lần mở app).
 */
export function layHoacTaoChungChiLan(
  ipLan: string,
  userDataDir?: string,
): ChungChiTlsLan {
  const fileCache = userDataDir ? path.join(userDataDir, 'scanner-tls.json') : null;
  if (fileCache && fs.existsSync(fileCache)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(fileCache, 'utf-8')) as {
        ipLan?: string;
        keyPem?: string;
        certPem?: string;
      };
      if (parsed.ipLan === ipLan && parsed.keyPem && parsed.certPem) {
        return { keyPem: parsed.keyPem, certPem: parsed.certPem };
      }
    } catch {
      // Tạo lại chứng chỉ mới nếu file cache lỗi
    }
  }

  const moi = taoChungChiTuKyX509(ipLan);
  if (fileCache) {
    try {
      fs.mkdirSync(path.dirname(fileCache), { recursive: true });
      fs.writeFileSync(
        fileCache,
        JSON.stringify({ ipLan, ...moi }, null, 2),
        'utf-8',
      );
    } catch {
      // Bỏ qua lỗi ghi cache không nghiêm trọng
    }
  }
  return moi;
}

