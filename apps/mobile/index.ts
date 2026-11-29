import { registerRootComponent } from 'expo';

import App from './App';

// Đăng ký component gốc với Expo (tự động gọi AppRegistry và thiết lập môi trường cho Expo Go / native build)
registerRootComponent(App);
