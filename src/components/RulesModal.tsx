import React from 'react';
import { X } from 'lucide-react';
import { AppTheme } from '../data/themes';

interface RulesModalProps {
  theme: AppTheme;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ theme, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-heading"
    >
      <div
        className={`w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.panelBorder}`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 id="rules-heading" className={`text-lg font-bold tracking-tight ${theme.textPrimary}`}>
            Luật chơi MathFlip Pro 6
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${theme.textSecondary}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className={`space-y-4 px-6 py-5 text-sm leading-relaxed ${theme.textSecondary}`}>
          <div>
            <h3 className={`font-bold ${theme.textPrimary}`}>1. Đáp án 100% duy nhất & Chọn đề kín</h3>
            <p className="mt-1">
              Mọi câu hỏi được bốc ra bàn (12, 20 hoặc 30 mảnh ghép) đều đảm bảo kết quả hoàn toàn
              khác nhau. Trong <strong className={theme.textPrimary}>Ngân hàng câu hỏi</strong>,
              danh sách chỉ hiển thị câu hỏi và tuyệt đối ẩn đáp án để giữ công bằng khi chọn đề.
            </p>
          </div>

          <div>
            <h3 className={`font-bold ${theme.textPrimary}`}>2. Ghép đúng bắn pháo hoa “Bùmmm!” · Ghép sai giữ 2,3 giây</h3>
            <p className="mt-1">
              Ghép đúng sẽ bung pháo hoa rực rỡ kèm âm thanh pháo thăng thiên “Bùmmm!”, cặp thẻ sáng
              xanh rồi biến mất khỏi ô (giữ nguyên vị trí các thẻ còn lại) và cộng +1 điểm. Ghép sai
              sẽ giữ mở đúng <strong className={theme.textPrimary}>2,3 giây</strong> kèm thanh đếm
              ngược trước khi tự úp lại.
            </p>
          </div>

          <div>
            <h3 className={`font-bold ${theme.textPrimary}`}>3. Gợi ý tạm thời sau 5 lần sai liên tiếp</h3>
            <p className="mt-1">
              Khi lật sai liên tiếp <strong className={theme.textPrimary}>5 lần</strong>, hệ thống
              tự động mở ngẫu nhiên <strong className="text-amber-300">2 thẻ GỢI Ý (còn 3 lượt)</strong>.
              Bộ đếm giảm dần <strong className={theme.textPrimary}>3 → 2 → 1 → 0</strong> sau mỗi
              lượt lật; hết 3 lượt nếu chưa ghép được, 2 thẻ gợi ý sẽ tự động úp mặt lại.
            </p>
          </div>

          <div>
            <h3 className={`font-bold ${theme.textPrimary}`}>4. 5 Giao diện đa sắc độ đồng bộ</h3>
            <p className="mt-1">
              Bấm nút chọn giao diện ở góc trên bên phải để chuyển đổi tức thì giữa 5 chủ đề (Bảng
              Đen Phấn Trắng, Đại Dương Sâu Thẳm, Không Gian Vũ Trụ, Thư Viện Cổ Điển, Bầu Trời Cực
              Quang) với bảng màu đa sắc độ đồng bộ cho toàn bộ bàn chơi.
            </p>
          </div>
        </div>

        <div className={`flex justify-end border-t border-white/10 px-6 py-3.5 ${theme.subPanelBg}`}>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg px-5 py-2 text-xs transition-colors ${theme.primaryButton}`}
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
