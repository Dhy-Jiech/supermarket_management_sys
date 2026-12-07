import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Card,
  Col,
  Collapse,
  Descriptions,
  Row,
  Space,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import {
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Globe,
  Info,
  Package,
  RefreshCw,
  Server,
  ShoppingCart,
  Smartphone,
  Wifi,
  XCircle,
} from 'lucide-react';
import { quanTriApi } from '../../models/services/quanTriApi';
import { dinhDangNgayGioVn } from '../../models/utils/dinhDang';
import { STROKE_WIDTH_CHUAN } from '../components/BieuTuong';

const { Title, Paragraph, Text } = Typography;

interface BuocHuongDan {
  key: string;
  tieuDe: string;
  tomTat: string;
  icon: React.ReactNode;
  cacBuoc: string[];
  luuY?: string;
}

const DANH_SACH_HUONG_DAN: BuocHuongDan[] = [
  {
    key: 'pos-ban-hang',
    tieuDe: '1. Bán hàng tại quầy POS & Thanh toán Tiền mặt / VietQR SePay',
    tomTat: 'Quét mã vạch, chọn đơn vị tính, gắn khách thành viên và thanh toán nhanh bằng phím tắt.',
    icon: <ShoppingCart size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    cacBuoc: [
      'Quét mã vạch trực tiếp hoặc bấm F1 để tìm nhanh sản phẩm theo tên, mã hàng hoặc mã vạch.',
      'Điều chỉnh số lượng, chọn đơn vị bán (Hộp / Lốc / Thùng) hoặc đọc cân trực tiếp đối với hàng cân ký.',
      'Bấm F2 để nhập số điện thoại khách hàng thân thiết (tích điểm tự động hoặc đổi voucher hợp lệ).',
      'Bấm F3 nếu cần mở thêm đơn lưu tạm khi khách đang chọn thêm hàng; bấm F4 để giảm giá tay (đơn giảm trên 5% cần PIN Quản lý).',
      'Bấm F5 để thanh toán Tiền mặt hoặc F6 để tạo mã VietQR SePay (hệ thống tự động xác nhận khi khách chuyển khoản xong) và in hóa đơn (F7 để in lại bill gần nhất).',
    ],
    luuY: 'Phím tắt nhanh: F1 Tìm hàng · F2 Khách hàng · F3 Đơn mới · F4 Giảm giá · F5 Tiền mặt · F6 VietQR · F7 In lại bill · F8 Camera AI · Ctrl+K Tra cứu kho · Ctrl+M Khuyến mãi.',
  },
  {
    key: 'mo-ket-ca',
    tieuDe: '2. Mở ca, Kết ca & Xử lý chênh lệch ca thu ngân',
    tomTat: 'Kiểm soát tiền mặt đầu ca, kiểm đếm cuối ca và đối soát minh bạch trước khi đăng xuất.',
    icon: <Clock size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    cacBuoc: [
      'Đầu ca làm việc, thu ngân nhập số tiền quỹ tiền mặt đầu ca tại màn hình Mở ca trước khi lập hóa đơn.',
      'Cuối ca, bấm vào cụm thông tin Thu ngân ở góc trên bên phải (hoặc chọn Kết ca làm việc trong Tác vụ khác).',
      'Kiểm đếm thực tế tiền mặt trong két và nhập vào biểu mẫu Kết ca. Hệ thống sẽ tự động đối chiếu với doanh thu thu tiền mặt trong ca.',
      'Nếu không có chênh lệch vượt ngưỡng, ca đóng hoàn tất và thu ngân có thể đăng xuất khỏi máy POS.',
      'Nếu có chênh lệch vượt ngưỡng cho phép, ca chuyển sang trạng thái Chờ xác nhận để Quản lý kiểm tra và duyệt tại mục Ca & Hóa đơn.',
    ],
    luuY: 'Thu ngân bắt buộc hoàn tất Kết ca trước khi đăng xuất để đảm bảo không bỏ sót giao dịch tiền mặt.',
  },
  {
    key: 'may-quet-ai',
    tieuDe: '3. Kết nối Máy quét mã vạch USB, Điện thoại không dây & Camera AI',
    tomTat: 'Tận dụng máy quét cầm tay, camera điện thoại và kiểm thử ngoại quan sản phẩm bằng AI.',
    icon: <Smartphone size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    cacBuoc: [
      'Máy quét USB: Cắm trực tiếp vào máy tính; ở màn hình Bán hàng POS hoặc Danh mục, quét mã vạch ngay mà không cần bấm chuột vào ô tìm kiếm.',
      'Máy quét điện thoại không dây: Bấm nút "Máy quét ĐT" trên thanh công cụ để hiện mã QR ghép nối. Dùng camera điện thoại quét mã QR 1 lần để quét liên tiếp nhiều sản phẩm.',
      'Camera AI (F8 trên POS): Hỗ trợ nhận diện sản phẩm mẫu và kiểm tra ngoại quan bao bì; có thể bật/tắt nhanh bất kỳ lúc nào mà không ảnh hưởng tốc độ bán hàng.',
    ],
  },
  {
    key: 'mua-hang-kho-fefo',
    tieuDe: '4. Quy trình Mua hàng → Nhận hàng FEFO → Nhập giá NCC → Kiểm kê & Hủy hàng hết hạn',
    tomTat: 'Quản lý vòng đời lô hàng từ đặt hàng nhà cung cấp đến xuất bán và hủy lô hết hạn.',
    icon: <Package size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    cacBuoc: [
      'Tạo đơn đặt hàng (PO) tại mục Mua hàng để xác định danh sách sản phẩm và số lượng cần nhập từ Nhà cung cấp.',
      'Khi hàng về, nhân viên lập Phiếu nhận hàng (kiểm đếm số lượng đạt, hàng thiếu, hàng lỗi và nhập số lô / hạn sử dụng theo FEFO). Hàng lỗi hoặc hàng giao sai ngoài đơn không cộng tồn kho.',
      'Sau khi kiểm nhận xong, Quản lý mở chức năng Nhập giá NCC để chốt đơn giá nhập thực tế, cập nhật giá vốn lô và tự động ghi nhận công nợ Nhà cung cấp.',
      'Định kỳ thực hiện Kiểm kê tồn kho theo lô FEFO tại mục Kiểm kê (hoặc trực tiếp trên POS), sau đó Quản lý duyệt phiếu điều chỉnh chênh lệch.',
      'Đối với các lô đã quá hạn sử dụng hoặc hư hỏng, nhân viên lập Phiếu hủy hàng tại Kho & Cận date hoặc từ menu Tác vụ khác trên POS; Quản lý xác nhận để trừ tồn lô và hạch toán chi phí hao hụt.',
    ],
    luuY: 'Hệ thống luôn tự động ưu tiên trừ tồn theo nguyên tắc FEFO (lô có hạn sử dụng gần nhất xuất trước) và tự động chặn bán các lô đã quá hạn.',
  },
  {
    key: 'khuyen-mai-online',
    tieuDe: '5. Khuyến mãi & Xử lý Đơn hàng Online từ Website KeyMart',
    tomTat: 'Thiết lập ưu đãi linh hoạt và xử lý đơn hàng trực tuyến đồng bộ thời gian thực.',
    icon: <Globe size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    cacBuoc: [
      'Tại mục Khuyến mãi, tạo chương trình giảm theo % hoặc số tiền VNĐ, áp dụng cho sản phẩm, nhóm hàng hoặc toàn hóa đơn kèm điều kiện giá trị đơn tối thiểu.',
      'Khi khách đặt hàng trên Website KeyMart (COD hoặc VietQR SePay), đơn hàng mới sẽ xuất hiện ngay tại mục Đơn hàng Online kèm số đếm chờ xử lý.',
      'Quy trình xử lý đơn Online: Xác nhận & Chuẩn bị hàng → Bàn giao vận chuyển (Đang giao) → Hoàn thành (tự động trừ tồn FEFO và phát hành hóa đơn).',
      'Trường hợp đơn chuyển khoản cần đối soát sao kê thủ công, Quản lý sử dụng nút Xác nhận đã nhận tiền kèm mã giao dịch ngân hàng.',
    ],
  },
];

const CONG_THUC_BAO_CAO = [
  {
    ten: 'Doanh thu thuần',
    congThuc: 'Doanh thu gộp − Chiết khấu / Khuyến mãi − Giá trị hàng khách đổi trả',
    moTa: 'Phản ánh doanh thu thực thu từ các hóa đơn đã hoàn tất trong kỳ báo cáo.',
  },
  {
    ten: 'Lợi nhuận gộp',
    congThuc: 'Doanh thu thuần − Giá vốn hàng bán (COGS)',
    moTa: 'Giá vốn được tính chính xác theo từng lô hàng FEFO đã xuất bán.',
  },
  {
    ten: 'Lợi nhuận ròng ước tính (P&L)',
    congThuc: 'Lợi nhuận gộp − Tổng thất thoát (Hủy hàng hết hạn / hư hỏng + Hao hụt kiểm kê + Chênh lệch quỹ ca)',
    moTa: 'Giúp quản lý đánh giá sát hiệu quả vận hành thực tế sau khi trừ hao hụt kho và quỹ.',
  },
  {
    ten: 'AOV (Giá trị trung bình mỗi đơn)',
    congThuc: 'Doanh thu thuần ÷ Tổng số hóa đơn hoàn tất',
    moTa: 'Đo lường mức chi tiêu trung bình của khách hàng trên một lần mua sắm.',
  },
  {
    ten: 'UPT (Số sản phẩm trung bình mỗi đơn)',
    congThuc: 'Tổng số lượng sản phẩm bán ra ÷ Tổng số hóa đơn hoàn tất',
    moTa: 'Đánh giá hiệu quả bán kèm và các chương trình khuyến mãi giỏ hàng.',
  },
  {
    ten: 'Nguyên tắc xuất kho FEFO',
    congThuc: 'Ưu tiên xuất lô có Hạn sử dụng gần nhất → Lô nhập sớm nhất (First Expired, First Out)',
    moTa: 'Giảm thiểu tối đa hàng tồn quá hạn, tự động khóa bán các lô đã hết hạn sử dụng.',
  },
];

export const HuongDanVaThongTinHeThongPage: React.FC = () => {
  const sucKhoeQuery = useQuery({
    queryKey: ['he-thong', 'suc-khoe'],
    queryFn: () => quanTriApi.kiemTraSucKhoeHeThong(),
    retry: 1,
    staleTime: 30_000,
  });

  const aiQuery = useQuery({
    queryKey: ['he-thong', 'trang-thai-ai'],
    queryFn: () => quanTriApi.layTrangThaiAiHeThong(),
    retry: 0,
    staleTime: 30_000,
  });

  const apiKetNoi = !sucKhoeQuery.isError && Boolean(sucKhoeQuery.data);
  const csdlKetNoi =
    apiKetNoi &&
    (sucKhoeQuery.data?.csdl?.toUpperCase() === 'OK' ||
      sucKhoeQuery.data?.csdl?.toUpperCase() === 'KET_NOI' ||
      sucKhoeQuery.data?.trangThai?.toUpperCase() === 'OK');
  const aiSanSang = !aiQuery.isError && Boolean(aiQuery.data?.sanSang);

  const itemsHuongDan = useMemo(
    () =>
      DANH_SACH_HUONG_DAN.map((muc) => ({
        key: muc.key,
        label: (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(100, 156, 28, 0.14)',
                color: '#084824',
                flexShrink: 0,
              }}
            >
              {muc.icon}
            </span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{muc.tieuDe}</div>
              <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                {muc.tomTat}
              </div>
            </div>
          </div>
        ),
        children: (
          <div style={{ paddingLeft: 40 }}>
            <ol style={{ margin: '0 0 10px 0', paddingLeft: 18, lineHeight: 1.75 }}>
              {muc.cacBuoc.map((buoc, idx) => (
                <li key={idx} style={{ marginBottom: 4 }}>
                  {buoc}
                </li>
              ))}
            </ol>
            {muc.luuY && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(100, 156, 28, 0.08)',
                  border: '1px solid rgba(100, 156, 28, 0.22)',
                  fontSize: 12.5,
                  color: 'var(--ds-text-primary)',
                }}
              >
                <strong>Lưu ý:</strong> {muc.luuY}
              </div>
            )}
          </div>
        ),
      })),
    [],
  );

  const lamMoiTrangThai = () => {
    void sucKhoeQuery.refetch();
    void aiQuery.refetch();
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Tabs
        defaultActiveKey="huong-dan"
        items={[
          {
            key: 'huong-dan',
            label: (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <BookOpen size={15} strokeWidth={STROKE_WIDTH_CHUAN} />
                Hướng dẫn sử dụng
              </span>
            ),
            children: (
              <Card
                className="qt-bento-card"
                title="Quy trình vận hành chuẩn KeyMart"
                extra={<Tag color="green">Dành cho Quản lý &amp; Nhân viên</Tag>}
              >
                <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                  Tổng hợp các quy trình thao tác chuẩn hàng ngày trên Cổng Quản trị, Quầy thu ngân POS và Website Đặt hàng Online.
                </Paragraph>
                <Collapse
                  defaultActiveKey={['pos-ban-hang', 'mo-ket-ca']}
                  items={itemsHuongDan}
                  bordered={false}
                  style={{ background: 'transparent' }}
                />
              </Card>
            ),
          },
          {
            key: 'thong-tin-he-thong',
            label: (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Info size={15} strokeWidth={STROKE_WIDTH_CHUAN} />
                Thông tin hệ thống &amp; Công thức
              </span>
            ),
            children: (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                {/* Trạng thái kết nối trực tiếp */}
                <Card
                  className="qt-bento-card"
                  title="Tình trạng kết nối dịch vụ"
                  extra={
                    <Button
                      size="small"
                      icon={<RefreshCw size={14} strokeWidth={STROKE_WIDTH_CHUAN} />}
                      loading={sucKhoeQuery.isFetching || aiQuery.isFetching}
                      onClick={lamMoiTrangThai}
                    >
                      Kiểm tra lại
                    </Button>
                  }
                >
                  <Row gutter={[12, 12]}>
                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ borderRadius: 14, height: '100%' }}>
                        <Space direction="vertical" size={6} style={{ width: '100%' }}>
                          <Space>
                            <Server size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
                            <Text strong>Máy chủ API</Text>
                          </Space>
                          <Tag
                            color={apiKetNoi ? 'green' : 'red'}
                            icon={
                              apiKetNoi ? (
                                <CheckCircle2 size={12} style={{ marginRight: 4, verticalAlign: -2 }} />
                              ) : (
                                <XCircle size={12} style={{ marginRight: 4, verticalAlign: -2 }} />
                              )
                            }
                          >
                            {sucKhoeQuery.isLoading
                              ? 'Đang kiểm tra...'
                              : apiKetNoi
                                ? 'Đang hoạt động'
                                : 'Mất kết nối'}
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Phiên bản API: {sucKhoeQuery.data?.phienBanApi || '1.0.0'}
                          </Text>
                        </Space>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ borderRadius: 14, height: '100%' }}>
                        <Space direction="vertical" size={6} style={{ width: '100%' }}>
                          <Space>
                            <Database size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
                            <Text strong>Cơ sở dữ liệu</Text>
                          </Space>
                          <Tag color={csdlKetNoi ? 'green' : 'red'}>
                            {sucKhoeQuery.isLoading
                              ? 'Đang kiểm tra...'
                              : csdlKetNoi
                                ? 'PostgreSQL Sẵn sàng'
                                : 'Chưa kết nối'}
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Sự kiện đồng bộ chờ: {sucKhoeQuery.data?.soSuKienOutboxCho ?? 0}
                          </Text>
                        </Space>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ borderRadius: 14, height: '100%' }}>
                        <Space direction="vertical" size={6} style={{ width: '100%' }}>
                          <Space>
                            <Camera size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
                            <Text strong>Camera AI</Text>
                          </Space>
                          <Tag color={aiSanSang ? 'green' : 'gold'}>
                            {aiQuery.isLoading
                              ? 'Đang kiểm tra...'
                              : aiSanSang
                                ? 'Trực tuyến (Sẵn sàng)'
                                : 'Chưa bật dịch vụ'}
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Nhận diện &amp; kiểm tra ngoại quan POS
                          </Text>
                        </Space>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ borderRadius: 14, height: '100%' }}>
                        <Space direction="vertical" size={6} style={{ width: '100%' }}>
                          <Space>
                            <CreditCard size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
                            <Text strong>Thanh toán &amp; Realtime</Text>
                          </Space>
                          <Space size={4} wrap>
                            <Tag color="green">VietQR SePay</Tag>
                            <Tag color="blue" icon={<Wifi size={11} style={{ marginRight: 3, verticalAlign: -1 }} />}>
                              Socket.IO
                            </Tag>
                          </Space>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Đồng bộ đơn Online &amp; máy quét ĐT
                          </Text>
                        </Space>
                      </Card>
                    </Col>
                  </Row>
                </Card>

                {/* Thông tin phiên bản phần mềm */}
                <Card className="qt-bento-card" title="Thông tin phần mềm">
                  <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
                    <Descriptions.Item label="Tên hệ thống">
                      KeyMart — Hệ thống Quản lý Siêu thị Mini
                    </Descriptions.Item>
                    <Descriptions.Item label="Phiên bản">
                      v1.0.0 (Cổng Quản trị · POS Quầy thu ngân · Website Online)
                    </Descriptions.Item>
                    <Descriptions.Item label="Múi giờ hiển thị">
                      Asia/Ho_Chi_Minh (dd/MM/yyyy)
                    </Descriptions.Item>
                    <Descriptions.Item label="Đơn vị tiền tệ">
                      Việt Nam Đồng (VNĐ — làm tròn nguyên đồng)
                    </Descriptions.Item>
                    <Descriptions.Item label="Thời gian máy chủ">
                      {sucKhoeQuery.data?.thoiGianMayChu
                        ? dinhDangNgayGioVn(sucKhoeQuery.data.thoiGianMayChu)
                        : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Dung lượng đĩa trống">
                      {sucKhoeQuery.data?.dungLuongDiaTrongMb != null
                        ? `${(sucKhoeQuery.data.dungLuongDiaTrongMb / 1024).toFixed(1)} GB`
                        : 'Đang ổn định'}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>

                {/* Giải thích công thức báo cáo */}
                <Card
                  className="qt-bento-card"
                  title={
                    <Space>
                      <Calculator size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
                      <span>Giải thích chỉ số &amp; Công thức báo cáo</span>
                    </Space>
                  }
                >
                  <Row gutter={[12, 12]}>
                    {CONG_THUC_BAO_CAO.map((item) => (
                      <Col xs={24} md={12} key={item.ten}>
                        <Card size="small" style={{ borderRadius: 14, height: '100%' }}>
                          <Title level={5} style={{ marginTop: 0, marginBottom: 6, fontSize: 14 }}>
                            {item.ten}
                          </Title>
                          <div
                            style={{
                              padding: '6px 10px',
                              borderRadius: 8,
                              background: 'rgba(100, 156, 28, 0.08)',
                              fontWeight: 600,
                              fontSize: 12.5,
                              marginBottom: 8,
                            }}
                          >
                            {item.congThuc}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12.5 }}>
                            {item.moTa}
                          </Text>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                </Card>
              </Space>
            ),
          },
        ]}
      />
    </Space>
  );
};

