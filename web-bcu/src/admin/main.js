import { createApp } from 'vue'
import AdminView from './AdminView.vue'
import './admin.css'
import '../styles/blue-detail.css'

createApp(AdminView).mount('#app')
window.dispatchEvent(new Event('bcu:admin-ready'))
