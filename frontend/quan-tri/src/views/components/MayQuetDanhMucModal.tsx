import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  Segmented,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import type { InputRef } from 'antd';
import {
  BarcodeOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  DisconnectOutlined,
  MobileOutlined,
  ReloadOutlined,
  ScanOutlined,
  UsbOutlined,
} from '@ant-design/icons';
import { QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  kiemTraCooldownMaVach,
  phatAmThanhQuet,
} from '../../models/services/mayQuetQuanTriClient';
import type {
  KetQuaXuLyQuetDanhMuc,
  PhienMayQuetDanhMucState,
} from '../../viewmodels/useMayQuetDanhMuc';

export type { KetQuaXuLyQuetDanhMuc };

const { Text } = Typography;

interface Props {
  open: boolean;
  onClose: () => void;
  dangTraCuu: boolean;
  phienMayQuet: PhienMayQuetDanhMucState;
  onQuetThanhCong: (maVach: string) => Promise<KetQuaXuLyQuetDanhMuc>;
}

type CheDoQuet = 'usb' | 'dien_thoai' | 'camera';

const CAMERA_CONTAINER_ID = 'qt-danh-muc-camera-reader';

export const MayQuetDanhMucModal: React.FC<Props> = ({
  open,
  onClose,
  dangTraCuu,
  phienMayQuet,
  onQuetThanhCong,
}) => {
  const [cheDo, setCheDo] = useState<CheDoQuet>('usb');
  const [maNhapTay, setMaNhapTay] = useState('');
  const inputUsbRef = useRef<InputRef>(null);

  // Trạng thái camera trực tiếp (thuộc vòng đời modal)
  const html5Ref = useRef<Html5Qrcode | null>(null);
  const [cameraDangChay, setCameraDangChay] = useState(false);
  const [loiCamera, setLoiCamera] = useState<string | null>(null);
  const maGanNhatRef = useRef<{ ma: string | null; luc: number }>({ ma: null, luc: 0 });
  const onQuetRef = useRef(onQuetThanhCong);
  onQuetRef.current = onQuetThanhCong;

  // Focus ô USB khi mở modal hoặc chuyển tab USB
  useEffect(() => {
    if (open && cheDo === 'usb') {
      const t = setTimeout(() => inputUsbRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [open, cheDo]);

  const dungCamera = async () => {
    const qr = html5Ref.current;
    html5Ref.current = null;
    if (qr) {
      try {
        if (qr.isScanning) await qr.stop();
      } catch {
        // ignore
      }
      try {
        qr.clear();
      } catch {
        // ignore
      }
    }
    setCameraDangChay(false);
  };

  // Khi đóng modal: CHỈ tắt camera máy tính, KHÔNG ngắt kết nối phiên WebSocket điện thoại!
  useEffect(() => {
    if (!open) {
      void dungCamera();
      setMaNhapTay('');
      setLoiCamera(null);
    }
  }, [open]);

  // Tự động khởi tạo phiên điện thoại nếu chưa có phiên đang chạy
  useEffect(() => {
    if (!open) return;
    if (cheDo === 'dien_thoai' && !phienMayQuet.sessionId && !phienMayQuet.dangTaoPhien) {
      void phienMayQuet.khoiTaoPhien();
    }
    if (cheDo !== 'camera') {
      void dungCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cheDo]);

  const batCamera = async () => {
    setLoiCamera(null);
    await dungCamera();
    try {
      const qr = new Html5Qrcode(CAMERA_CONTAINER_ID, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
        verbose: false,
      });
      html5Ref.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (decodedText) => {
          const ma = decodedText.trim();
          if (
            kiemTraCooldownMaVach(
              ma,
              maGanNhatRef.current.ma,
              maGanNhatRef.current.luc,
              Date.now(),
              1800,
            )
          ) {
            return;
          }
          maGanNhatRef.current = { ma, luc: Date.now() };
          void (async () => {
            const kq = await onQuetRef.current(ma);
            phatAmThanhQuet(kq.thanhCong);
          })();
        },
        () => undefined,
      );
      setCameraDangChay(true);
    } catch (err) {
      setLoiCamera(
        err instanceof Error
          ? `Không thể bật camera: ${err.message}. Hãy cấp quyền camera hoặc dùng chế độ Điện thoại / USB.`
          : 'Không thể khởi động camera trên thiết bị này.',
      );
      setCameraDangChay(false);
    }
  };

  const xuLyGuiUsb = async () => {
    const ma = maNhapTay.trim();
    if (!ma) return;
    setMaNhapTay('');
    const kq = await onQuetRef.current(ma);
    phatAmThanhQuet(kq.thanhCong);
  };

  const {
    sessionId,
    trangThaiDt,
    tenThietBi,
    dangTaoPhien,
    loiDt,
    urlCongKhai,
    linkGhepNoi,
    capNhatUrlCongKhai,
    khoiTaoPhien,
    ngatKetNoi,
  } = phienMayQuet;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={560}
      destroyOnClose
      title={
        <Space>
          <span
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: '#0D3B2E',
              color: '#7ED957',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ScanOutlined />
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Quét mã vạch tự động điền sản phẩm</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Tra cứu DB nội bộ & Open Food Facts (chỉ gợi ý, không tự lưu)
            </Text>
          </div>
        </Space>
      }
    >
      <div style={{ marginBottom: 16 }}>
        <Segmented
          block
          value={cheDo}
          onChange={(val) => setCheDo(val as CheDoQuet)}
          options={[
            {
              value: 'usb',
              label: (
                <Space size={6}>
                  <UsbOutlined />
                  <span>Máy quét USB</span>
                </Space>
              ),
            },
            {
              value: 'dien_thoai',
              label: (
                <Space size={6}>
                  <MobileOutlined />
                  <span>Điện thoại (QR)</span>
                </Space>
              ),
            },
            {
              value: 'camera',
              label: (
                <Space size={6}>
                  <CameraOutlined />
                  <span>Camera máy tính</span>
                </Space>
              ),
            },
          ]}
        />
      </div>

      {cheDo === 'usb' && (
        <div
          style={{
            padding: 18,
            borderRadius: 14,
            border: '1px solid rgba(13, 59, 46, 0.16)',
            background: 'rgba(236, 253, 243, 0.45)',
          }}
        >
          <Text strong style={{ display: 'block', marginBottom: 8 }}>
            Quét bằng đầu đọc USB/Bluetooth hoặc nhập mã vạch
          </Text>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              ref={inputUsbRef}
              size="large"
              prefix={<BarcodeOutlined style={{ color: '#0D3B2E' }} />}
              placeholder="Đưa đầu đọc vào mã vạch hoặc gõ 893... rồi nhấn Enter"
              value={maNhapTay}
              onChange={(e) => setMaNhapTay(e.target.value)}
              onPressEnter={() => void xuLyGuiUsb()}
              disabled={dangTraCuu}
            />
            <Button
              type="primary"
              size="large"
              loading={dangTraCuu}
              onClick={() => void xuLyGuiUsb()}
              style={{ background: '#0D3B2E', borderColor: '#0D3B2E' }}
            >
              Tra cứu
            </Button>
          </Space.Compact>
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 10 }}>
            Hệ thống sẽ kiểm tra mã vạch trong cửa hàng trước; nếu chưa có sẽ tự động lấy tên, thương hiệu và ảnh gợi ý từ Open Food Facts.
          </Text>
        </div>
      )}

      {cheDo === 'dien_thoai' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Space>
              <Badge
                status={
                  trangThaiDt === 'connected'
                    ? 'success'
                    : trangThaiDt === 'waiting'
                      ? 'processing'
                      : 'default'
                }
                text={
                  trangThaiDt === 'connected'
                    ? `Đã kết nối: ${tenThietBi || 'Điện thoại'}`
                    : trangThaiDt === 'waiting'
                      ? 'Đang chờ điện thoại quét QR...'
                      : 'Chưa kết nối'
                }
              />
              {sessionId && <Tag color="green">Phiên {sessionId}</Tag>}
            </Space>
            <Space size={6}>
              <Button
                size="small"
                icon={<ReloadOutlined />}
                loading={dangTaoPhien}
                onClick={() => void khoiTaoPhien()}
              >
                Tạo mã mới
              </Button>
              {sessionId && (
                <Button
                  size="small"
                  danger
                  icon={<DisconnectOutlined />}
                  onClick={ngatKetNoi}
                >
                  Ngắt kết nối
                </Button>
              )}
            </Space>
          </div>

          {loiDt && <Alert type="error" showIcon message={loiDt} />}

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: 18,
              borderRadius: 14,
              border: '1px dashed rgba(13, 59, 46, 0.28)',
              background: '#ffffff',
            }}
          >
            {linkGhepNoi ? (
              <>
                <QRCodeSVG value={linkGhepNoi} size={196} level="M" fgColor="#0D3B2E" />
                <Text style={{ marginTop: 10, fontSize: 12, color: '#0D3B2E', fontWeight: 600 }}>
                  Quét mã QR này 1 lần — kết nối sẽ giữ liên tục cho nhiều sản phẩm kể cả khi đóng cửa sổ này
                </Text>
              </>
            ) : (
              <Text type="secondary">Đang khởi tạo mã QR ghép nối...</Text>
            )}
          </div>

          <div>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Địa chỉ truy cập trên điện thoại (LAN HTTPS / Cloudflare / localhost qua ADB):
            </Text>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                value={urlCongKhai}
                onChange={(e) => capNhatUrlCongKhai(e.target.value)}
                placeholder="https://192.168.x.x:5174"
              />
              <Button
                icon={<CopyOutlined />}
                disabled={!linkGhepNoi}
                onClick={() => {
                  if (!linkGhepNoi) return;
                  void navigator.clipboard.writeText(linkGhepNoi);
                  message.success('Đã sao chép liên kết ghép nối điện thoại');
                }}
              >
                Sao chép
              </Button>
            </Space.Compact>
          </div>

          {trangThaiDt === 'connected' && (
            <Alert
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              message="Điện thoại đã kết nối liên tục! Bạn có thể đóng cửa sổ này và quét liên tiếp nhiều sản phẩm."
            />
          )}
        </div>
      )}

      {cheDo === 'camera' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loiCamera && <Alert type="warning" showIcon message={loiCamera} />}
          <div
            id={CAMERA_CONTAINER_ID}
            style={{
              width: '100%',
              minHeight: 240,
              borderRadius: 14,
              overflow: 'hidden',
              background: '#0D3B2E',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ECFDF3',
            }}
          >
            {!cameraDangChay && (
              <div style={{ textAlign: 'center', padding: 24 }}>
                <CameraOutlined style={{ fontSize: 32, color: '#7ED957', marginBottom: 8 }} />
                <div>Nhấn nút bên dưới để bật camera và đưa mã vạch vào khung hình</div>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            {!cameraDangChay ? (
              <Button
                type="primary"
                icon={<CameraOutlined />}
                onClick={() => void batCamera()}
                style={{ background: '#0D3B2E', borderColor: '#0D3B2E' }}
              >
                Bật camera quét mã
              </Button>
            ) : (
              <Button danger onClick={() => void dungCamera()}>
                Tắt camera
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
