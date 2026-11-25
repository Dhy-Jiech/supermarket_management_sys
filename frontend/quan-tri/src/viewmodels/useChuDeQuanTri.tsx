import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DESIGN_TOKENS,
  docCheDoGiaoDienDaLuu,
  layBangMau,
  luuVaApDungCheDoGiaoDien,
  type CheDoGiaoDien,
} from '@sieuthi/shared';
import { ConfigProvider, theme as antdTheme, type ThemeConfig } from 'antd';
import viVN from 'antd/locale/vi_VN';

interface ContextChuDeQuanTri {
  cheDo: CheDoGiaoDien;
  laToi: boolean;
  datCheDo: (cheDo: CheDoGiaoDien) => void;
  chuyenCheDo: () => void;
}

const ChuDeQuanTriContext = createContext<ContextChuDeQuanTri | null>(null);

export function taoCauHinhAntdTheme(cheDo: CheDoGiaoDien): ThemeConfig {
  const mau = layBangMau(cheDo);
  const laToi = cheDo === 'toi';

  return {
    algorithm: laToi ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: mau.nhanChinh,
      colorPrimaryHover: mau.nhanHover,
      colorPrimaryBg: mau.nhanNenNhat,
      colorPrimaryBorder: mau.nhanVien,
      colorInfo: laToi ? '#7ED957' : '#0D3B2E',
      colorInfoBg: laToi ? '#13271F' : '#F0FDF4',
      colorInfoBorder: laToi ? '#264A3B' : '#BBF7D0',
      colorSuccess: mau.thanhCong,
      colorWarning: mau.canhBao,
      colorError: mau.loi,
      colorText: mau.chuChinh,
      colorTextBase: mau.chuChinh,
      colorTextSecondary: mau.chuPhu,
      colorBgBase: mau.beMat,
      colorBgLayout: mau.nenTrang,
      colorBgContainer: mau.beMat,
      colorBgElevated: mau.beMat,
      colorBorder: mau.vien,
      colorBorderSecondary: mau.vien,
      borderRadius: DESIGN_TOKENS.boGoc.input,
      borderRadiusLG: DESIGN_TOKENS.boGoc.modal,
      borderRadiusSM: DESIGN_TOKENS.boGoc.nho,
      fontSize: DESIGN_TOKENS.kieuChu.noiDungChinh.size,
      fontFamily: DESIGN_TOKENS.kieuChu.fontFamily,
      controlHeight: DESIGN_TOKENS.chieuCao.inputChuan,
    },
    components: {
      Layout: {
        bodyBg: mau.nenTrang,
        headerBg: mau.beMat,
        siderBg: laToi ? '#121A17' : '#FFFFFF',
      },
      Button: {
        controlHeight: DESIGN_TOKENS.chieuCao.nutChuan,
        controlHeightLG: DESIGN_TOKENS.chieuCao.nutLon,
        controlHeightSM: DESIGN_TOKENS.chieuCao.nutNho,
        borderRadius: DESIGN_TOKENS.boGoc.nut,
        borderRadiusLG: DESIGN_TOKENS.boGoc.nut,
        borderRadiusSM: DESIGN_TOKENS.boGoc.nut,
        primaryColor: laToi ? '#0B110F' : '#FFFFFF',
        primaryShadow: 'none',
      },
      Input: {
        controlHeight: DESIGN_TOKENS.chieuCao.inputChuan,
        borderRadius: DESIGN_TOKENS.boGoc.input,
        activeBorderColor: mau.nhanChinh,
        hoverBorderColor: mau.nhanChinh,
      },
      InputNumber: {
        controlHeight: DESIGN_TOKENS.chieuCao.inputChuan,
        borderRadius: DESIGN_TOKENS.boGoc.input,
        activeBorderColor: mau.nhanChinh,
        hoverBorderColor: mau.nhanChinh,
      },
      Select: {
        controlHeight: DESIGN_TOKENS.chieuCao.inputChuan,
        borderRadius: DESIGN_TOKENS.boGoc.input,
        optionSelectedBg: mau.nhanNenNhat,
      },
      DatePicker: {
        controlHeight: DESIGN_TOKENS.chieuCao.inputChuan,
        borderRadius: DESIGN_TOKENS.boGoc.input,
      },
      Card: {
        borderRadiusLG: DESIGN_TOKENS.boGoc.theKpi,
        paddingLG: 20,
        colorBorderSecondary: mau.vien,
      },
      Table: {
        headerBg: mau.bangHeaderNen,
        headerColor: mau.chuPhu,
        rowHoverBg: mau.bangHoverNen,
        borderColor: mau.vien,
        cellPaddingBlock: 14,
        cellPaddingInline: 16,
        headerSplitColor: 'transparent',
      },
      Modal: {
        borderRadiusLG: DESIGN_TOKENS.boGoc.modal,
        contentBg: mau.beMat,
        headerBg: mau.beMat,
      },
      Tag: {
        borderRadiusSM: DESIGN_TOKENS.boGoc.chip,
      },
      Alert: {
        colorInfoBg: laToi ? '#13271F' : '#F0FDF4',
        colorInfoBorder: laToi ? '#264A3B' : '#BBF7D0',
        colorInfo: laToi ? '#7ED957' : '#0D3B2E',
        colorTextHeading: laToi ? '#ECFDF3' : '#1F2937',
        colorText: laToi ? '#D1DDD6' : '#1F2937',
      },
    },
  };
}

export const ChuDeQuanTriProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cheDo, setCheDo] = useState<CheDoGiaoDien>(() => docCheDoGiaoDienDaLuu());

  useEffect(() => {
    luuVaApDungCheDoGiaoDien(cheDo);
  }, [cheDo]);

  const datCheDo = useCallback((cheDoMoi: CheDoGiaoDien) => {
    setCheDo(cheDoMoi);
  }, []);

  const chuyenCheDo = useCallback(() => {
    setCheDo((prev) => (prev === 'sang' ? 'toi' : 'sang'));
  }, []);

  const antdConfig = useMemo(() => taoCauHinhAntdTheme(cheDo), [cheDo]);
  const giaTriContext = useMemo<ContextChuDeQuanTri>(
    () => ({
      cheDo,
      laToi: cheDo === 'toi',
      datCheDo,
      chuyenCheDo,
    }),
    [cheDo, datCheDo, chuyenCheDo],
  );

  return (
    <ChuDeQuanTriContext.Provider value={giaTriContext}>
      <ConfigProvider locale={viVN} theme={antdConfig}>
        {children}
      </ConfigProvider>
    </ChuDeQuanTriContext.Provider>
  );
};

export function useChuDeQuanTri(): ContextChuDeQuanTri {
  const ctx = useContext(ChuDeQuanTriContext);
  if (!ctx) {
    throw new Error('useChuDeQuanTri phải được sử dụng bên trong ChuDeQuanTriProvider');
  }
  return ctx;
}

