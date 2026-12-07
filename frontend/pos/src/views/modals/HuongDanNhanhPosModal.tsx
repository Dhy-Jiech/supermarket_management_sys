import React from 'react';
import { BookOpen, Keyboard, ShoppingCart, Clock, Smartphone, X } from 'lucide-react';

interface HuongDanNhanhPosModalProps {
  mo: boolean;
  onDong: () => void;
}

const PHIM_TAT = [
  { phim: 'F1', moTa: 'Tìm kiếm / Quét mã vạch sản phẩm' },
  { phim: 'F2', moTa: 'Nhập số điện thoại khách hàng thân thiết' },
  { phim: 'F3', moTa: 'Tạo đơn lưu tạm mới' },
  { phim: 'F4', moTa: 'Áp dụng giảm giá tay cho dòng hoặc đơn' },
  { phim: 'F5', moTa: 'Thanh toán Tiền mặt' },
  { phim: 'F6', moTa: 'Thanh toán chuyển khoản VietQR SePay' },
  { phim: 'F7', moTa: 'In lại hóa đơn gần nhất' },
  { phim: 'F8', moTa: 'Mở Camera AI nhận diện / kiểm thử sản phẩm' },
  { phim: 'Ctrl + K', moTa: 'Mở nhanh màn hình Tra cứu hàng hóa & tồn kho' },
  { phim: 'Ctrl + M', moTa: 'Xem các chương trình Khuyến mãi đang áp dụng' },
];

export const HuongDanNhanhPosModal: React.FC<HuongDanNhanhPosModalProps> = ({
  mo,
  onDong,
}) => {
  if (!mo) return null;

  return (
    <div
      className="pos-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn nhanh POS"
    >
      <div className="pos-modal" style={{ maxWidth: 680, width: '94vw' }}>
        <div className="pos-modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 16 }}>
            <BookOpen size={18} color="#084824" />
            Hướng dẫn nhanh Quầy thu ngân POS
          </h2>
          <button type="button" className="btn-icon" onClick={onDong} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div
          className="pos-modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: '72vh', overflowY: 'auto' }}
        >
          <section>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 8 }}>
              <Keyboard size={16} color="#084824" />
              <span>Bảng phím tắt bán hàng</span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 8,
              }}
            >
              {PHIM_TAT.map((item) => (
                <div
                  key={item.phim}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--ds-surface-muted, #f8fafc)',
                    border: '1px solid var(--ds-border, #e2e8f0)',
                    fontSize: 13,
                  }}
                >
                  <kbd
                    style={{
                      minWidth: 58,
                      textAlign: 'center',
                      padding: '2px 7px',
                      borderRadius: 6,
                      fontWeight: 700,
                      fontSize: 12,
                      background: 'rgba(100, 156, 28, 0.14)',
                      color: '#084824',
                    }}
                  >
                    {item.phim}
                  </kbd>
                  <span>{item.moTa}</span>
                </div>
              ))}
            </div>
          </section>

          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                border: '1px solid var(--ds-border, #e2e8f0)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 6 }}>
                <ShoppingCart size={15} color="#084824" />
                <span>Bán hàng &amp; Giảm giá</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.65 }}>
                <li>Quét mã vạch USB trực tiếp bất cứ lúc nào để thêm hàng vào giỏ.</li>
                <li>Giảm giá tay trên 5% giá trị đơn yêu cầu nhập mã PIN Quản lý.</li>
                <li>Khi mất mạng, đơn Tiền mặt vẫn lưu vào hàng đợi và tự đồng bộ khi có mạng lại.</li>
              </ul>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 12,
                border: '1px solid var(--ds-border, #e2e8f0)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 6 }}>
                <Clock size={15} color="#084824" />
                <span>Ca làm việc &amp; Kho quầy</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.65 }}>
                <li>Bắt buộc hoàn tất <strong>Kết ca</strong> trước khi đăng xuất khỏi quầy.</li>
                <li>Dùng mục <strong>Tác vụ khác</strong> để Nhận hàng NCC, Kiểm kê tồn kho hoặc Lập phiếu hủy hàng hết hạn.</li>
              </ul>
            </div>
          </section>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(100, 156, 28, 0.08)',
              border: '1px solid rgba(100, 156, 28, 0.24)',
              fontSize: 13,
            }}
          >
            <Smartphone size={16} color="#084824" style={{ flexShrink: 0 }} />
            <span>
              <strong>Mẹo:</strong> Bấm nút <em>Máy quét ĐT</em> trên thanh trên cùng để dùng camera điện thoại làm máy quét mã vạch không dây.
            </span>
          </div>
        </div>

        <div className="pos-modal-footer">
          <button type="button" className="btn btn-primary" onClick={onDong}>
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};

