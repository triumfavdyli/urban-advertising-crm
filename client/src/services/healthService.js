import api from './api'

export async function getHealth() {
  try {
    const { data } = await api.get('/health')
    return { server: true, database: data.database === 'connected' }
  } catch (error) {
    return { server: Boolean(error.response), database: false }
  }
}
