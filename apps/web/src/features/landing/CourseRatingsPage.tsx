import { useLanguage } from '../../context/LanguageContext';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import { CourseEvaluationListPage } from '../evaluations/CourseEvaluationListPage';

// Trang công khai hiển thị danh sách đánh giá và nhận xét môn học từ trang Landing
export const CourseRatingsPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Thanh điều hướng trên cùng quay về trang Landing */}
      <div className="bg-white border-b border-slate-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/landing')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t("Back to Landing")}</span>
          </button>
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
            <h1 className="font-black text-sm text-slate-900 tracking-tight">{t("Course Ratings & Reviews")}</h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/campus-selection')}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-[#005DA7] transition-all shadow-xs cursor-pointer"
        >
          <span>{t("Get Started")}</span>
        </button>
      </div>

      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <CourseEvaluationListPage />
      </div>
    </div>
  );
};
