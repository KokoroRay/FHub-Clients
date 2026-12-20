import React, { useEffect, useRef } from 'react';

// Cấu trúc dữ liệu hạt cho hiệu ứng nền 3D
interface Particle {
  x: number;
  y: number;
  z: number;
  ox: number; // Tọa độ x gốc
  oy: number; // Tọa độ y gốc
  oz: number; // Tọa độ z gốc
  vx: number;
  vy: number;
  vz: number;
  color: string;
}

// Component nền canvas 3D tạo hiệu ứng chòm sao chuyển động theo chuột
export const ThreeBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Tham số chiếu phối cảnh 3D
    const focalLength = 400;
    const centerX = width / 2;
    const centerY = height / 2;

    // Tương tác chuột
    const mouse = { x: 0, y: 0, tx: 0, ty: 0, radius: 150 };
    
    // Khởi tạo danh sách hạt
    const particleCount = 120;
    const particles: Particle[] = [];
    const colors = ['#8b5cf6', '#a78bfa', '#6366f1', '#818cf8', '#3b82f6'];

    for (let i = 0; i < particleCount; i++) {
      // Đặt vị trí các hạt trên lớp vỏ hình cầu 3D
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const radius = 250 + Math.random() * 150;

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);

      particles.push({
        x,
        y,
        z,
        ox: x,
        oy: y,
        oz: z,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        vz: (Math.random() - 0.5) * 0.5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    const handleMouseMove = (e: MouseEvent) => {
      // Chuẩn hóa tọa độ chuột quanh tâm màn hình
      mouse.tx = e.clientX - centerX;
      mouse.ty = e.clientY - centerY;
    };

    window.addEventListener('mousemove', handleMouseMove);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Vòng lặp hoạt ảnh
    let angleX = 0.001;
    let angleY = 0.001;

    const animate = () => {
      ctx.clearRect(0, 0, width, height);

      // Nền tối với hiệu ứng gradient tỏa tròn
      const bgGrad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        10,
        width / 2,
        height / 2,
        Math.max(width, height)
      );
      bgGrad.addColorStop(0, '#0f0c1b');
      bgGrad.addColorStop(1, '#05020a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Làm mượt chuyển động chuột
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;

      // Góc xoay dựa trên vị trí chuột và độ trôi
      const rx = angleX + mouse.y * 0.00002;
      const ry = angleY + mouse.x * 0.00002;

      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);

      // Chiếu tọa độ 3D sang 2D và vẽ hạt
      const projected: { sx: number; sy: number; sz: number; scale: number; alpha: number; color: string }[] = [];

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Dịch chuyển chậm tọa độ gốc
        p.ox += p.vx;
        p.oy += p.vy;
        p.oz += p.vz;

        // Đảo chiều khi chạm biên hình cầu
        const dist = Math.sqrt(p.ox * p.ox + p.oy * p.oy + p.oz * p.oz);
        if (dist > 450 || dist < 150) {
          p.vx *= -1;
          p.vy *= -1;
          p.vz *= -1;
        }

        // Xoay 3D theo trục Y
        let x1 = p.ox * cosY - p.oz * sinY;
        let z1 = p.oz * cosY + p.ox * sinY;

        // Xoay 3D theo trục X
        let y2 = p.oy * cosX - z1 * sinX;
        let z2 = z1 * cosX + p.oy * sinX;

        // Phép chiếu phối cảnh
        const zOffset = 300; // Đẩy chiều sâu
        const scale = focalLength / (focalLength + z2 + zOffset);
        const sx = centerX + x1 * scale;
        const sy = centerY + y2 * scale;

        // Độ mờ dựa theo chiều sâu
        const alpha = Math.max(0.1, Math.min(1, scale * 0.8));

        projected.push({ sx, sy, sz: z2, scale, alpha, color: p.color });
      }

      // Vẽ đường nối giữa các hạt (hiệu ứng chòm sao)
      ctx.lineWidth = 0.5;
      for (let i = 0; i < projected.length; i++) {
        const p1 = projected[i];
        for (let j = i + 1; j < projected.length; j++) {
          const p2 = projected[j];

          // Tính khoảng cách 2D
          const dx = p1.sx - p2.sx;
          const dy = p1.sy - p2.sy;
          const dist2D = Math.sqrt(dx * dx + dy * dy);

          // Vẽ đường nối cho các hạt gần nhau
          if (dist2D < 95) {
            const lineAlpha = (1 - dist2D / 95) * 0.15 * Math.min(p1.alpha, p2.alpha);
            ctx.strokeStyle = `rgba(139, 92, 246, ${lineAlpha})`;
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();
          }
        }
      }

      // Vẽ các điểm hạt
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        const radius = Math.max(1, p.scale * 3);

        // Thêm hiệu ứng phát sáng nhẹ cho các hạt lớn/gần hơn
        if (p.scale > 0.8) {
          ctx.shadowBlur = p.scale * 8;
          ctx.shadowColor = p.color;
        } else {
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1.0;

      // Trôi chậm liên tục theo thời gian
      angleX += 0.0005;
      angleY += 0.0003;

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block z-0" />;
};
