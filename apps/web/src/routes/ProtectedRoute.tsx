import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

// Props cho route guard kiểm tra đăng nhập và phân quyền theo vai trò
export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: React.ReactNode;
}

// Route guard bảo vệ các trang yêu cầu đăng nhập và tùy chọn giới hạn vai trò truy cập
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { currentRole, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    // Chưa đăng nhập: chuyển hướng về trang landing
    return <Navigate to="/landing" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentRole)) {
    // Không đủ quyền: chuyển hướng về trang chủ
    return <Navigate to="/" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};
