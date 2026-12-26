import { createApp } from 'vue'
import AdminView from './AdminView.vue'
import './admin.css'
import '../styles/lavender.css'

createApp(AdminView).mount('#app')
window.dispatchEvent(new Event('sg:admin-ready'))
