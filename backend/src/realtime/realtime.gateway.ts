import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';

@WebSocketGateway({
  namespace: '/ws',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server?: Server;

  handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      const maMay =
        (client.handshake.query?.maMay as string) ||
        (client.handshake.headers?.['x-may-id'] as string);

      if (maMay) {
        client.join(`may:${maMay}`);
      }

      const maDonOnline = client.handshake.query?.maDonOnline as string | undefined;
      if (maDonOnline && typeof maDonOnline === 'string') {
        client.join(`don-online:${maDonOnline.trim().toUpperCase()}`);
      }

      if (token) {
        const secret =
          process.env.JWT_SECRET ||
          'sieuthi_mini_jwt_super_secret_key_at_least_32_characters';
        const payload = jwt.verify(token, secret) as any;
        const vaiTro = payload.vaiTroMa || payload.vaiTro;
        if (vaiTro) {
          client.join(`vai-tro:${vaiTro}`);
        }
        if (payload.chiNhanhId) {
          client.join(`chi-nhanh:${payload.chiNhanhId}`);
        }
      }

      // Phát phiên bản API ngay khi bắt tay (SRS 4.4 & 10.5)
      client.emit('he-thong.phien-ban', {
        phienBanApi: '1.0.0',
        phienBanToiThieuPos: '1.0.0',
      });
    } catch {
      // Cho phép giữ kết nối tối thiểu hoặc ngắt nếu token lỗi
    }
  }

  handleDisconnect(_client: Socket) {
    // Cleanup tự động bởi Socket.IO
  }

  phatSuKienThanhToanQr(
    maMay: string,
    payload: {
      qrId: string;
      soTien: number;
      maGiaoDich: string | null;
      tuDong: boolean;
      hoaDonId?: string | null;
      maHoaDon?: string | null;
    },
  ) {
    this.server?.to(`may:${maMay}`).emit('thanh-toan.qr.xac-nhan', payload);
  }

  phatThanhToanQrXacNhan(
    maMay: string,
    payload: {
      qrId: string;
      soTien: number;
      maGiaoDich: string | null;
      tuDong: boolean;
      hoaDonId?: string | null;
      maHoaDon?: string | null;
    },
  ) {
    this.phatSuKienThanhToanQr(maMay, payload);
  }

  phatCanhBaoQuanLy(tenSuKien: string, payload: any) {
    this.server?.to('vai-tro:QUAN_LY').emit(tenSuKien, payload);
  }

  phatCaChoXacNhan(payload: { caId: string; tongChenhLech: number }) {
    this.phatCanhBaoQuanLy('ca.cho-xac-nhan', payload);
  }

  phatCanhBaoGiamTay(payload: {
    hoaDonId: string;
    maHd: string;
    nguoiBanId: string;
    soTienGiamTay: number;
    lyDo: string;
  }) {
    this.phatCanhBaoQuanLy('canh-bao.giam-tay', payload);
  }

  phatCapNhatDiem(
    maMay: string,
    payload: { khachHangId: string; diemHienCo: number },
  ) {
    this.server?.to(`may:${maMay}`).emit('diem.cap-nhat', payload);
  }

  phatSuKienDonOnline(
    chiNhanhId: string,
    tenSuKien: string,
    payload: any,
    maDon?: string,
  ) {
    this.server?.to(`chi-nhanh:${chiNhanhId}`).emit(tenSuKien, payload);
    this.server?.to('vai-tro:QUAN_LY').emit(tenSuKien, payload);
    this.server?.to('vai-tro:KIEM_KHO').emit(tenSuKien, payload);
    if (maDon) {
      this.server
        ?.to(`don-online:${maDon.trim().toUpperCase()}`)
        .emit(tenSuKien, payload);
    }
  }

  phatLenhKiemKeGiaoCa(
    chiNhanhId: string,
    payload: {
      phieuKiemKeId: string;
      maPhieu: string;
      caId: string;
      maCa: string;
      mocKetCa: string;
      soMatHang: number;
    },
  ) {
    this.server?.to(`chi-nhanh:${chiNhanhId}`).emit('kiem-ke.giao-ca.moi', payload);
    this.server?.to('vai-tro:QUAN_LY').emit('kiem-ke.giao-ca.moi', payload);
    this.server?.to('vai-tro:KIEM_KHO').emit('kiem-ke.giao-ca.moi', payload);
  }
}
