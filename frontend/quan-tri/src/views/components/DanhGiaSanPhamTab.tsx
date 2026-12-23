import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  MessageOutlined,
  ReloadOutlined,
  SearchOutlined,
  StarFilled,
} from '@ant-design/icons';
import {
  layNhanTrangThai,
  type DanhGiaSanPhamQuanTriView,
} from '@sieuthi/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Rate,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { quanTriApi } from '../../models/services/quanTriApi';
import { dinhDangNgayGioVn } from '../../models/utils/dinhDang';
import { ProductImage } from './ProductImage';

export const DanhGiaSanPhamTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [locTrangThai, setLocTrangThai] = useState<string>('TAT_CA');
  const [locSao, setLocSao] = useState<number | undefined>(undefined);
  const [locChuaPhanHoi, setLocChuaPhanHoi] = useState<boolean>(false);
  const [tuKhoa, setTuKhoa] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [danhGiaDangTraLoi, setDanhGiaDangTraLoi] =
    useState<DanhGiaSanPhamQuanTriView | null>(null);
  const [formPhanHoi] = Form.useForm();

  const danhSachQuery = useQuery({
    queryKey: [
      'danh-gia-san-pham',
      locTrangThai,
      locSao ?? 'ALL',
      locChuaPhanHoi,
      tuKhoa,
      page,
    ],
    queryFn: () =>
      quanTriApi.layDanhSachDanhGiaSanPham({
        trangThai: locTrangThai !== 'TAT_CA' ? locTrangThai : undefined,
        soSao: locSao,
        chuaPhanHoi: locChuaPhanHoi || undefined,
        tuKhoa: tuKhoa.trim() || undefined,
        page,
        limit: 15,
      }),
  });

  const lamMoi = () => {
    void queryClient.invalidateQueries({ queryKey: ['danh-gia-san-pham'] });
  };

  const doiTrangThaiMut = useMutation({
    mutationFn: (p: { id: string; trangThai: 'HIEN_THI' | 'DA_AN' }) =>
      quanTriApi.capNhatTrangThaiDanhGia(p.id, p.trangThai),
    onSuccess: (kq) => {
      message.success(
        kq.trangThai === 'DA_AN'
          ? 'Đã ẩn đánh giá và cập nhật lại điểm trung bình sản phẩm.'
          : 'Đã hiển thị lại đánh giá trên Website.',
      );
      lamMoi();
    },
    onError: (err) => {
      message.error(
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đánh giá',
      );
    },
  });

  const phanHoiMut = useMutation({
    mutationFn: (p: { id: string; phanHoiCuaHang: string }) =>
      quanTriApi.phanHoiDanhGiaSanPham(p.id, p.phanHoiCuaHang),
    onSuccess: () => {
      message.success('Đã lưu phản hồi của cửa hàng KeyMart.');
      setDanhGiaDangTraLoi(null);
      formPhanHoi.resetFields();
      lamMoi();
    },
    onError: (err) => {
      message.error(
        err instanceof Error ? err.message : 'Không thể gửi phản hồi',
      );
    },
  });

  const tk = danhSachQuery.data?.thongKe ?? {
    tongDanhGia: 0,
    chuaPhanHoi: 0,
    daAn: 0,
    diemTrungBinh: null,
  };

  return (
    <div>
      {/* 4 Thẻ KPI Bento */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          marginBottom: 16,
        }}
      >
        {[
          {
            nhan: 'Điểm trung bình (Hiển thị)',
            giaTri: tk.diemTrungBinh != null ? `${tk.diemTrungBinh.toFixed(1)} ★` : '—',
            mauSo: '#0D3B2E',
            nen: '#F0FDF4',
            vien: '#BBF7D0',
            onClick: () => {
              setLocTrangThai('HIEN_THI');
              setLocChuaPhanHoi(false);
              setPage(1);
            },
          },
          {
            nhan: 'Tổng lượt đánh giá',
            giaTri: tk.tongDanhGia,
            mauSo: '#084824',
            nen: '#ECFDF5',
            vien: '#A7F3D0',
            onClick: () => {
              setLocTrangThai('TAT_CA');
              setLocChuaPhanHoi(false);
              setPage(1);
            },
          },
          {
            nhan: 'Chưa phản hồi',
            giaTri: tk.chuaPhanHoi,
            mauSo: '#D97706',
            nen: '#FFFBEB',
            vien: '#FDE68A',
            onClick: () => {
              setLocChuaPhanHoi(true);
              setLocTrangThai('TAT_CA');
              setPage(1);
            },
          },
          {
            nhan: 'Đã ẩn (vi phạm / spam)',
            giaTri: tk.daAn,
            mauSo: '#6B7280',
            nen: '#F9FAFB',
            vien: '#E5E7EB',
            onClick: () => {
              setLocTrangThai('DA_AN');
              setLocChuaPhanHoi(false);
              setPage(1);
            },
          },
        ].map((kpi) => (
          <div
            key={kpi.nhan}
            onClick={kpi.onClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') kpi.onClick();
            }}
            style={{
              background: kpi.nen,
              border: `1px solid ${kpi.vien}`,
              borderRadius: 18,
              padding: '14px 18px',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#4B5563' }}>
              {kpi.nhan}
            </div>
            <div
              className="so-tien"
              style={{ fontSize: 26, fontWeight: 800, color: kpi.mauSo, marginTop: 4 }}
            >
              {kpi.giaTri}
            </div>
          </div>
        ))}
      </div>

      {/* Bộ lọc */}
      <Card
        style={{ borderRadius: 20, borderColor: '#E5E7EB', marginBottom: 16 }}
        styles={{ body: { padding: '14px 18px' } }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm tên SP, mã đơn, SĐT khách..."
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
                setPage(1);
              }}
              style={{ width: 250, borderRadius: 10 }}
            />
            <Select
              value={locTrangThai}
              onChange={(v) => {
                setLocTrangThai(v);
                setPage(1);
              }}
              style={{ width: 155 }}
              options={[
                { value: 'TAT_CA', label: 'Tất cả trạng thái' },
                { value: 'HIEN_THI', label: 'Đang hiển thị' },
                { value: 'DA_AN', label: 'Đã ẩn' },
              ]}
            />
            <Select
              allowClear
              placeholder="Lọc theo sao"
              value={locSao}
              onChange={(v) => {
                setLocSao(v);
                setPage(1);
              }}
              style={{ width: 135 }}
              options={[5, 4, 3, 2, 1].map((s) => ({
                value: s,
                label: (
                  <span>
                    {s} <StarFilled style={{ color: '#F59E0B', fontSize: 12 }} />
                  </span>
                ),
              }))}
            />
            <Button
              type={locChuaPhanHoi ? 'primary' : 'default'}
              style={
                locChuaPhanHoi
                  ? { background: '#0D3B2E', borderColor: '#0D3B2E' }
                  : undefined
              }
              onClick={() => {
                setLocChuaPhanHoi((prev) => !prev);
                setPage(1);
              }}
            >
              Chưa phản hồi ({tk.chuaPhanHoi})
            </Button>
          </Space>
          <Button icon={<ReloadOutlined />} onClick={lamMoi}>
            Làm mới
          </Button>
        </div>
      </Card>

      {/* Bảng đánh giá */}
      <Card
        style={{ borderRadius: 20, borderColor: '#E5E7EB' }}
        styles={{ body: { padding: 0 } }}
      >
        <Table<DanhGiaSanPhamQuanTriView>
          rowKey="id"
          loading={danhSachQuery.isLoading}
          dataSource={danhSachQuery.data?.items ?? []}
          scroll={{ x: 960 }}
          locale={{
            emptyText: (
              <Empty description="Chưa có đánh giá sản phẩm nào phù hợp bộ lọc" />
            ),
          }}
          pagination={{
            current: page,
            pageSize: 15,
            total: danhSachQuery.data?.total ?? 0,
            showSizeChanger: false,
            onChange: (p) => setPage(p),
          }}
          columns={[
            {
              title: 'SẢN PHẨM',
              key: 'sanPham',
              width: 240,
              render: (_v, r) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <ProductImage
                    tenSanPham={r.tenHang}
                    hinhAnh={r.hinhAnh}
                    hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                    maNhom={r.maNhom}
                    tenNhom={r.tenNhom}
                    kichThuoc={42}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 13,
                        color: '#111827',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {r.tenHang}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#6B7280' }}>
                      {r.maHang} • {r.tenNhom}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              title: 'KHÁCH HÀNG & ĐƠN',
              key: 'khach',
              width: 185,
              render: (_v, r) => (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>
                    {r.tenKhachHang}
                  </div>
                  <div style={{ fontSize: 12, color: '#4B5563' }}>{r.soDienThoai}</div>
                  <Tag color="green" style={{ marginTop: 4, fontSize: 11 }}>
                    <CheckCircleOutlined style={{ marginRight: 4 }} />
                    {r.maDon}
                  </Tag>
                </div>
              ),
            },
            {
              title: 'ĐÁNH GIÁ & PHẢN HỒI',
              key: 'noiDung',
              render: (_v, r) => (
                <div>
                  <Space size={8} wrap>
                    <Rate disabled value={r.soSao} style={{ fontSize: 14, color: '#F59E0B' }} />
                    <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                      {dinhDangNgayGioVn(r.taoLuc)}
                    </Typography.Text>
                  </Space>
                  <div style={{ marginTop: 4, fontSize: 13, color: '#1F2937' }}>
                    {r.noiDung || (
                      <Typography.Text type="secondary" italic>
                        (Khách chỉ chấm sao, không kèm nhận xét)
                      </Typography.Text>
                    )}
                  </div>
                  {r.phanHoiCuaHang && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 10px',
                        background: '#F0FDF4',
                        border: '1px solid #BBF7D0',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    >
                      <div style={{ fontWeight: 700, color: '#0D3B2E' }}>
                        Phản hồi KeyMart
                        {r.tenNguoiPhanHoi ? ` (${r.tenNguoiPhanHoi})` : ''}:
                      </div>
                      <div style={{ color: '#374151', marginTop: 2 }}>
                        {r.phanHoiCuaHang}
                      </div>
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'TRẠNG THÁI',
              dataIndex: 'trangThai',
              width: 130,
              render: (v: string) => {
                const info = layNhanTrangThai(v);
                return <Tag color={info.mau}>{info.nhan}</Tag>;
              },
            },
            {
              title: 'THAO TÁC',
              key: 'thaoTac',
              width: 190,
              render: (_v, r) => (
                <Space size={6} wrap>
                  <Button
                    size="small"
                    type={r.phanHoiCuaHang ? 'default' : 'primary'}
                    icon={<MessageOutlined />}
                    style={
                      !r.phanHoiCuaHang
                        ? { background: '#0D3B2E', borderColor: '#0D3B2E' }
                        : undefined
                    }
                    onClick={() => {
                      setDanhGiaDangTraLoi(r);
                      formPhanHoi.setFieldsValue({
                        phanHoiCuaHang: r.phanHoiCuaHang || '',
                      });
                    }}
                  >
                    {r.phanHoiCuaHang ? 'Sửa' : 'Trả lời'}
                  </Button>
                  <Tooltip
                    title={
                      r.trangThai === 'HIEN_THI'
                        ? 'Ẩn đánh giá khỏi Website (tự cập nhật điểm TB)'
                        : 'Hiển thị lại đánh giá lên Website'
                    }
                  >
                    <Button
                      size="small"
                      danger={r.trangThai === 'HIEN_THI'}
                      icon={
                        r.trangThai === 'HIEN_THI' ? (
                          <EyeInvisibleOutlined />
                        ) : (
                          <EyeOutlined />
                        )
                      }
                      loading={doiTrangThaiMut.isPending}
                      onClick={() =>
                        doiTrangThaiMut.mutate({
                          id: r.id,
                          trangThai: r.trangThai === 'HIEN_THI' ? 'DA_AN' : 'HIEN_THI',
                        })
                      }
                    >
                      {r.trangThai === 'HIEN_THI' ? 'Ẩn' : 'Hiện'}
                    </Button>
                  </Tooltip>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Modal trả lời phản hồi */}
      <Modal
        open={Boolean(danhGiaDangTraLoi)}
        onCancel={() => {
          setDanhGiaDangTraLoi(null);
          formPhanHoi.resetFields();
        }}
        title={
          danhGiaDangTraLoi
            ? `Phản hồi đánh giá — ${danhGiaDangTraLoi.tenHang}`
            : 'Phản hồi đánh giá'
        }
        okText="Lưu phản hồi"
        cancelText="Hủy"
        okButtonProps={{
          loading: phanHoiMut.isPending,
          style: { background: '#0D3B2E', borderColor: '#0D3B2E' },
        }}
        onOk={() => {
          formPhanHoi.validateFields().then((vals) => {
            if (!danhGiaDangTraLoi) return;
            phanHoiMut.mutate({
              id: danhGiaDangTraLoi.id,
              phanHoiCuaHang: String(vals.phanHoiCuaHang || '').trim(),
            });
          });
        }}
      >
        {danhGiaDangTraLoi && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, color: '#4B5563', marginBottom: 4 }}>
              <strong>{danhGiaDangTraLoi.tenKhachHang}</strong> (đơn #{danhGiaDangTraLoi.maDon})
            </div>
            <Rate disabled value={danhGiaDangTraLoi.soSao} style={{ fontSize: 14 }} />
            <div
              style={{
                marginTop: 6,
                padding: 10,
                background: '#F6F7F8',
                borderRadius: 10,
                fontSize: 13,
              }}
            >
              {danhGiaDangTraLoi.noiDung || '(Không kèm nhận xét)'}
            </div>
          </div>
        )}
        <Form form={formPhanHoi} layout="vertical">
          <Form.Item
            name="phanHoiCuaHang"
            label="Nội dung phản hồi của KeyMart"
            rules={[
              { required: true, message: 'Vui lòng nhập nội dung phản hồi' },
              { min: 2, message: 'Nội dung phản hồi tối thiểu 2 ký tự' },
              { max: 1000, message: 'Tối đa 1.000 ký tự' },
            ]}
          >
            <Input.TextArea
              rows={4}
              maxLength={1000}
              showCount
              placeholder="Cảm ơn quý khách đã tin tưởng mua sắm tại KeyMart..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

