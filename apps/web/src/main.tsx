import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Tự động tải lại trang khi lệch chunk sau khi deploy, có giới hạn tần suất và phá cache
window.addEventListener('vite:preloadError', (event) => {
  console.warn('New deployment chunk mismatch detected:', event)
  const reloadKey = 'fhub_chunk_reload_timestamp'
  const lastReload = Number(sessionStorage.getItem(reloadKey) || 0)
  const now = Date.now()

  // Giới hạn tải lại tối đa 1 lần mỗi 15 giây để tránh vòng lặp vô hạn
  if (now - lastReload > 15000) {
    sessionStorage.setItem(reloadKey, String(now))
    // Thêm tham số timestamp để buộc trình duyệt tải index.html và URL chunk mới nhất
    const url = new URL(window.location.href)
    url.searchParams.set('_v', String(now))
    window.location.replace(url.toString())
  } else {
    console.error('Repeated chunk load failure. Halting reload loop to allow ErrorBoundary fallback.')
  }
})

// Khởi tạo và gắn ứng dụng React vào phần tử #root
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
