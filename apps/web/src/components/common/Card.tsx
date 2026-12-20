import React from 'react';

// Props cho component khung Card
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  hoverable?: boolean;
  className?: string;
  bordered?: boolean;
  rainbowGlow?: boolean;
}

// Component khung chứa nội dung Card hỗ trợ viền, hover và hiệu ứng phát sáng
export const Card: React.FC<CardProps> = ({
  children,
  hoverable = false,
  bordered = true,
  rainbowGlow = false,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl transition-all duration-200 ${
        bordered ? 'border border-slate-200/80 dark:border-slate-800 shadow-xs' : ''
      } ${
        rainbowGlow
          ? 'rainbow-glow-card'
          : hoverable
            ? 'hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5'
            : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

// Phần đầu của Card
export const CardHeader: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => <div className={`p-5 pb-3 border-b border-slate-100 dark:border-slate-800/80 ${className}`}>{children}</div>;

// Phần thân của Card
export const CardBody: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => <div className={`p-5 ${className}`}>{children}</div>;

// Phần chân của Card
export const CardFooter: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => <div className={`p-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 ${className}`}>{children}</div>;
