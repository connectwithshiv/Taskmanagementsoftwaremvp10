/**
 * API Client for making HTTP requests to the backend
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const API_TIMEOUT = import.meta.env.VITE_API_TIMEOUT || 30000;

class ApiClient {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.timeout = API_TIMEOUT;
  }

  /**
   * Get authorization token from localStorage
   */
  getAuthToken() {
    const auth = localStorage.getItem('taskManagement_auth');
    if (auth) {
      try {
        const authData = JSON.parse(auth);
        return authData.token;
      } catch (error) {
        console.error('Error parsing auth token:', error);
        return null;
      }
    }
    return null;
  }

  /**
   * Make HTTP request
   */
  async request(endpoint, options = {}) {
    const { method = 'GET', body, headers = {}, requiresAuth = true } = options;

    const url = `${this.baseURL}${endpoint}`;

    const config = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    };

    // Add authorization header if required
    if (requiresAuth) {
      const token = this.getAuthToken();
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }

    // Add body for non-GET requests
    if (body && method !== 'GET') {
      config.body = JSON.stringify(body);
    }

    try {
      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      config.signal = controller.signal;

      const response = await fetch(url, config);
      clearTimeout(timeoutId);

      // Parse response
      const data = await response.json();

      // Check if request was successful
      if (!response.ok) {
        throw {
          status: response.status,
          message: data.message || 'Request failed',
          errors: data.errors,
          data,
        };
      }

      return data;
    } catch (error) {
      // Handle timeout
      if (error.name === 'AbortError') {
        throw {
          status: 408,
          message: 'Request timeout',
        };
      }

      // Handle network errors
      if (!error.status) {
        throw {
          status: 0,
          message: 'Network error. Please check your connection.',
        };
      }

      // Re-throw API errors
      throw error;
    }
  }

  /**
   * GET request
   */
  async get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  /**
   * POST request
   */
  async post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'POST', body });
  }

  /**
   * PUT request
   */
  async put(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'PUT', body });
  }

  /**
   * DELETE request
   */
  async delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }

  /**
   * PATCH request
   */
  async patch(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'PATCH', body });
  }
}

// Create singleton instance
const apiClient = new ApiClient();

export default apiClient;

// Export convenience methods
export const { get, post, put, patch, delete: del } = apiClient;
