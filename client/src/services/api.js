import axios from 'axios'

const api = axios.create({
  // Production always uses the address of the website itself (public/_redirects forwards /api
  // to the backend). Many phones block the login cookie when it comes from another site.
  baseURL: import.meta.env.PROD
    ? '/api'
    : import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
  withCredentials: true,
})

export default api
