import React, { useEffect, useRef, useState } from 'react';
import {
  CloseOutlined,
  DeleteOutlined,
  MessageOutlined,
  PlusOutlined,
  RobotOutlined,
  SendOutlined,
  SettingOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  Badge,
  Button,
  Card,
  Descriptions,
  Input,
  Modal,
  Popconfirm,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { dinhDangNgayGioVn } from '../../models/utils/dinhDang';
import { useChatbotQueries } from '../../viewmodels/useQuanTriQueries';

const GOI_Y_NHANH = [
  'Doanh thu hôm nay?',
  'Hàng sắp hết hạn?',
  'Sản phẩm sắp hết kho?',
  'Top sản phẩm bán chạy?',
  'Khuyến mãi đang chạy?',
  'Hướng dẫn thao tác nhanh',
];

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          style={{
            background: '#e2e8f0',
            padding: '1px 4px',
            borderRadius: 4,
            fontSize: 12,
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MarkdownNhe({ noiDung }: { noiDung: string }) {
  const lines = noiDung.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    // Bảng Markdown | ... | ... |
    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const parseRow = (r: string) =>
        r
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(tableLines[0]);
      const dataRows = tableLines.slice(2).map(parseRow);

      blocks.push(
        <div
          key={`tbl-${i}`}
          style={{ overflowX: 'auto', margin: '6px 0' }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 12,
              background: '#ffffff',
              borderRadius: 6,
              overflow: 'hidden',
            }}
          >
            <thead>
              <tr style={{ background: '#e2e8f0' }}>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    style={{
                      padding: '4px 6px',
                      textAlign: 'left',
                      border: '1px solid #cbd5e1',
                      fontWeight: 600,
                    }}
                  >
                    {renderInlineMarkdown(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      style={{
                        padding: '4px 6px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      {renderInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <div
          key={`h3-${i}`}
          style={{ fontWeight: 700, fontSize: 13.5, margin: '4px 0' }}
        >
          {renderInlineMarkdown(line.slice(4))}
        </div>,
      );
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push(
        <div key={`li-${i}`} style={{ paddingLeft: 10, marginBottom: 2 }}>
          • {renderInlineMarkdown(line.slice(2))}
        </div>,
      );
    } else if (line.length > 0) {
      blocks.push(
        <div key={`p-${i}`} style={{ marginBottom: 3 }}>
          {renderInlineMarkdown(line)}
        </div>,
      );
    }
    i++;
  }

  return <div>{blocks}</div>;
}

export const ChatbotWidget: React.FC = () => {
  const [dangMo, setDangMo] = useState(false);
  const [moCauHinh, setMoCauHinh] = useState(false);
  const [phienId, setPhienId] = useState<string | undefined>(undefined);
  const [noiDungNhap, setNoiDungNhap] = useState('');
  const [promptNhap, setPromptNhap] = useState('');
  const cuonXuongRef = useRef<HTMLDivElement | null>(null);

  const {
    lichSu,
    guiTinNhan,
    taoPhienMoi,
    xoaLichSu,
    cauHinh,
    capNhatPrompt,
    xoaCache,
  } = useChatbotQueries(phienId);

  const tinNhans = lichSu.data?.tinNhans ?? [];
  const phienHienTaiId = phienId ?? lichSu.data?.phienHienTai?.id;

  useEffect(() => {
    if (cauHinh.data?.systemPrompt) {
      setPromptNhap(String(cauHinh.data.systemPrompt));
    }
  }, [cauHinh.data?.systemPrompt]);

  useEffect(() => {
    if (dangMo && cuonXuongRef.current) {
      cuonXuongRef.current.scrollTop = cuonXuongRef.current.scrollHeight;
    }
  }, [dangMo, tinNhans.length, guiTinNhan.isPending]);

  const xuLyGui = async (cauHoi?: string) => {
    const text = (cauHoi ?? noiDungNhap).trim();
    if (!text || guiTinNhan.isPending) return;
    if (!cauHoi) setNoiDungNhap('');

    const kq = await guiTinNhan.mutateAsync({
      noiDung: text,
      phienId: phienHienTaiId,
    });
    if (kq.phienId && kq.phienId !== phienId) {
      setPhienId(kq.phienId);
    }
  };

  const xuLyTaoPhienMoi = async () => {
    const phienMoi = await taoPhienMoi.mutateAsync();
    setPhienId(phienMoi.id);
  };

  const xuLyXoaPhien = async () => {
    await xoaLichSu.mutateAsync(phienHienTaiId);
    setPhienId(undefined);
  };

  return (
    <div
      style={{
        position: 'fixed',
        right: 24,
        bottom: 24,
        zIndex: 1050,
      }}
    >
      {dangMo ? (
        <Card
          size="small"
          styles={{
            header: {
              background: 'linear-gradient(135deg, #0D3B2E 0%, #155E4B 100%)',
              color: '#fff',
              padding: '8px 12px',
            },
            body: {
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              height: 490,
            },
          }}
          style={{
            width: 410,
            maxWidth: 'calc(100vw - 32px)',
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.22)',
            borderRadius: 12,
            overflow: 'hidden',
          }}
          title={
            <Space size={8}>
              <RobotOutlined style={{ fontSize: 18, color: '#fff' }} />
              <span style={{ color: '#fff', fontWeight: 600 }}>
                Trợ lý Quản trị AI
              </span>
            </Space>
          }
          extra={
            <Space size={4}>
              <Tooltip title="Cấu hình System Prompt & Cache giảm token">
                <Button
                  type="text"
                  size="small"
                  icon={<SettingOutlined style={{ color: '#fff' }} />}
                  onClick={() => {
                    void cauHinh.refetch();
                    setMoCauHinh(true);
                  }}
                />
              </Tooltip>
              <Tooltip title="Tạo đoạn chat mới">
                <Button
                  type="text"
                  size="small"
                  icon={<PlusOutlined style={{ color: '#fff' }} />}
                  loading={taoPhienMoi.isPending}
                  onClick={() => void xuLyTaoPhienMoi()}
                />
              </Tooltip>
              <Popconfirm
                title="Xóa cuộc trò chuyện hiện tại?"
                okText="Xóa"
                cancelText="Hủy"
                onConfirm={() => void xuLyXoaPhien()}
              >
                <Tooltip title="Xóa đoạn chat">
                  <Button
                    type="text"
                    size="small"
                    icon={<DeleteOutlined style={{ color: '#fff' }} />}
                    loading={xoaLichSu.isPending}
                  />
                </Tooltip>
              </Popconfirm>
              <Button
                type="text"
                size="small"
                icon={<CloseOutlined style={{ color: '#fff' }} />}
                onClick={() => setDangMo(false)}
              />
            </Space>
          }
        >
          {/* Khung hiển thị tin nhắn */}
          <div
            ref={cuonXuongRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 12,
              background: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {tinNhans.length === 0 && (
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: 12,
                  fontSize: 13,
                  color: '#334155',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>
                  Xin chào! Tôi là Trợ lý Quản trị Siêu thị Mini.
                </div>
                <div>
                  Bạn có thể hỏi nhanh về <b>doanh thu</b>, <b>tồn kho</b>,{' '}
                  <b>hàng cận date FEFO</b>, <b>đơn nhập/NCC</b> hoặc{' '}
                  <b>khuyến mãi</b>.
                </div>
              </div>
            )}

            {tinNhans.map((tin) => {
              const laUser = tin.vaiTro === 'NGUOI_DUNG';
              return (
                <div
                  key={tin.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: laUser ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div
                    style={{
                      maxWidth: '90%',
                      padding: '8px 12px',
                      borderRadius: laUser
                        ? '12px 12px 2px 12px'
                        : '12px 12px 12px 2px',
                      background: laUser ? '#0D3B2E' : 'var(--ds-bg-surface)',
                      color: laUser ? '#ffffff' : 'var(--ds-text-primary)',
                      border: laUser ? 'none' : '1px solid var(--ds-border)',
                      fontSize: 13,
                      lineHeight: 1.5,
                    }}
                  >
                    {laUser ? (
                      tin.noiDung
                    ) : (
                      <MarkdownNhe noiDung={tin.noiDung} />
                    )}
                  </div>
                  <Typography.Text
                    type="secondary"
                    style={{ fontSize: 10.5, marginTop: 2 }}
                  >
                    {tin.taoLuc ? dinhDangNgayGioVn(tin.taoLuc) : ''}
                    {!laUser && tin.nguonXuLy === 'CACHE_NOI_BO' && (
                      <Tag
                        color="green"
                        style={{ marginLeft: 6, fontSize: 10, lineHeight: '16px' }}
                      >
                        Từ Cache · 0 token
                      </Tag>
                    )}
                    {!laUser && tin.nguonXuLy?.startsWith('HYBRID_') && (
                        <Tag
                          color="purple"
                          style={{ marginLeft: 6, fontSize: 10, lineHeight: '16px' }}
                        >
                          AI + Dữ liệu thật
                        </Tag>
                      )}
                  </Typography.Text>
                </div>
              );
            })}

            {guiTinNhan.isPending && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px 12px 12px 2px',
                  padding: '8px 12px',
                  fontSize: 12.5,
                  color: '#64748b',
                }}
              >
                Đang tra cứu dữ liệu & soạn trả lời...
              </div>
            )}
          </div>

          {/* Nút gợi ý nhanh */}
          <div
            style={{
              padding: '6px 10px',
              borderTop: '1px solid #e2e8f0',
              background: '#ffffff',
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              whiteSpace: 'nowrap',
            }}
          >
            {GOI_Y_NHANH.map((goiY) => (
              <Tag
                key={goiY}
                color="green"
                icon={<ThunderboltOutlined />}
                style={{ cursor: 'pointer', margin: 0, flexShrink: 0 }}
                onClick={() => void xuLyGui(goiY)}
              >
                {goiY}
              </Tag>
            ))}
          </div>

          {/* Ô nhập câu hỏi */}
          <div
            style={{
              padding: 10,
              borderTop: '1px solid #e2e8f0',
              background: '#ffffff',
              display: 'flex',
              gap: 8,
            }}
          >
            <Input
              value={noiDungNhap}
              onChange={(e) => setNoiDungNhap(e.target.value)}
              onPressEnter={() => void xuLyGui()}
              placeholder="Hỏi về doanh thu, tồn kho, FEFO..."
              disabled={guiTinNhan.isPending}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={guiTinNhan.isPending}
              onClick={() => void xuLyGui()}
            />
          </div>
        </Card>
      ) : (
        <Tooltip title="Mở Trợ lý Quản trị AI" placement="left">
          <Badge dot color="green" offset={[-4, 4]}>
            <Button
              type="primary"
              shape="circle"
              size="large"
              icon={<MessageOutlined style={{ fontSize: 22 }} />}
              style={{
                width: 54,
                height: 54,
                boxShadow: '0 8px 24px rgba(13, 59, 46, 0.34)',
              }}
              onClick={() => setDangMo(true)}
            />
          </Badge>
        </Tooltip>
      )}
      <Modal
        title="Cấu hình System Prompt & Cache giảm Token"
        open={moCauHinh}
        onCancel={() => setMoCauHinh(false)}
        footer={null}
        width={620}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          <div>
            <Typography.Text strong>
              System Prompt (Lệnh chỉ dẫn AI chỉ dùng dữ liệu hệ thống):
            </Typography.Text>
            <Input.TextArea
              rows={6}
              value={promptNhap}
              onChange={(e) => setPromptNhap(e.target.value)}
              style={{ marginTop: 6, fontSize: 13 }}
            />
            <Space style={{ marginTop: 8 }}>
              <Button
                type="primary"
                loading={capNhatPrompt.isPending}
                onClick={() => void capNhatPrompt.mutateAsync(promptNhap)}
              >
                Lưu System Prompt
              </Button>
              <Button
                onClick={() => {
                  const macDinh = cauHinh.data?.systemPromptMacDinh;
                  if (macDinh) setPromptNhap(String(macDinh));
                }}
              >
                Khôi phục mặc định
              </Button>
            </Space>
          </div>

          <Descriptions
            size="small"
            bordered
            column={2}
            title="Trạng thái kết nối LLM & Cache giảm Token"
          >
            <Descriptions.Item label="Kết nối AI (API Key)">
              {(cauHinh.data?.trangThaiLlm as any)?.daCauHinhKey ? (
                <Tag color="green">
                  Đã nạp {(cauHinh.data?.trangThaiLlm as any)?.nhaCungCap} (
                  {(cauHinh.data?.trangThaiLlm as any)?.model})
                </Tag>
              ) : (
                <Tag color="orange">Chưa nhận API Key (đang chạy nội bộ)</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Lỗi LLM gần nhất">
              {(cauHinh.data?.trangThaiLlm as any)?.loiGanNhat ? (
                <Typography.Text type="danger" style={{ fontSize: 12 }}>
                  {(cauHinh.data?.trangThaiLlm as any)?.loiGanNhat}
                </Typography.Text>
              ) : (
                <Typography.Text type="secondary">Không có</Typography.Text>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Tổng lượt hỏi">
              {(cauHinh.data?.thongKeCache as any)?.tongLuotHoi ?? 0}
            </Descriptions.Item>
            <Descriptions.Item label="Hit Cache phản hồi (0 token)">
              {(cauHinh.data?.thongKeCache as any)?.soLuotHitCachePhanHoi ?? 0}
            </Descriptions.Item>
            <Descriptions.Item label="Hit Cache truy vấn DB">
              {(cauHinh.data?.thongKeCache as any)?.soLuotHitCacheDuLieu ?? 0}
            </Descriptions.Item>
            <Descriptions.Item label="Tỷ lệ tiết kiệm token">
              <Tag color="green">
                {(cauHinh.data?.thongKeCache as any)?.tyLeTietKiemPhanTram ?? 0}%
              </Tag>
            </Descriptions.Item>
          </Descriptions>

          <div style={{ textAlign: 'right' }}>
            <Button
              danger
              loading={xoaCache.isPending}
              onClick={() => void xoaCache.mutateAsync()}
            >
              Xóa bộ nhớ đệm Cache
            </Button>
          </div>
        </Space>
      </Modal>
    </div>
  );
};

