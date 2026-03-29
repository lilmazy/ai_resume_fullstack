/**
 * Auth Service — uses the FastAPI backend for authentication.
 * 
 * Auth flow:
 * 1. register() → POST /auth/register (creates recruiter user)
 * 2. login() → POST /auth/login (returns JWT access token)
 * 3. getCurrentUser() → GET /auth/me (gets user profile with JWT)
 * 4. logout() → clears local JWT (no server-side session)
 */
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export const authService = {
    /**
     * Register a new user via backend API
     * @param {string} email 
     * @param {string} password 
     * @param {string} firstName 
     * @param {string} lastName 
     * @param {string} role - 'recruiter' or 'candidate'
     * @returns {Promise} Created user object
     */
    register: async (email, password, firstName, lastName, role = 'recruiter') => {
        const endpoint = role === 'candidate' ? '/auth/register/candidate' : '/auth/register/recruiter';
        const response = await axios.post(`${API_BASE_URL}${endpoint}`, {
            first_name: firstName,
            last_name: lastName,
            email,
            password,
        });
        return response.data;
    },

    /**
     * Login via backend API (returns JWT access token)
     * The backend uses OAuth2PasswordRequestForm, so we must send
     * form-urlencoded data with 'username' and 'password' fields.
     * @param {string} email 
     * @param {string} password 
     * @returns {Promise} { access_token, token_type }
     */
    login: async (email, password) => {
        const formData = new URLSearchParams();
        formData.append('username', email);    // OAuth2 uses 'username' field
        formData.append('password', password);

        const response = await axios.post(`${API_BASE_URL}/auth/login`, formData, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
        return response.data; // { access_token, token_type }
    },

    /**
     * Get the current logged-in user's profile via backend API.
     * Hits either /auth/me (recruiter) or /api/candidate/me (candidate)
     * @param {string} token - JWT access token
     * @returns {Promise} User object { id, first_name, last_name, email }
     */
    getCurrentUser: async (token) => {
        // First, decode token to see which /me endpoint to hit
        let role = 'recruiter';
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            role = payload.role || 'recruiter';
        } catch (e) {
            console.error('Error decoding token for role:', e);
        }

        const endpoint = role === 'candidate' ? '/api/candidate/me' : '/auth/me';
        const response = await axios.get(`${API_BASE_URL}${endpoint}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return { ...response.data, role }; // Ensure role is attached to the user object
    },

    /**
     * Logout — no server-side session to destroy, just clear local state.
     * This is a no-op on the network side.
     */
    logout: async () => {
        // Backend uses stateless JWT — nothing to call server-side
    },

    /**
     * Determine role from user data.
     * Decodes the JWT if available, otherwise checks the user object.
     * @param {Object} user - Backend user object
     * @param {string} token - Optional JWT token to decode
     * @returns {string} Role string
     */
    getUserRole: (user, token = null) => {
        if (token) {
            try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                if (payload.role) return payload.role;
            } catch (e) {
                console.error('Error decoding role from token:', e);
            }
        }
        
        if (user && user.role) return user.role;
        
        // Fallback: check if the user came from a specific source or has certain fields
        // But ideally, the token or the 'me' response now includes this.
        return 'candidate'; 
    },

    /**
     * Save a frontend-only role override to localStorage.
     * @param {string} email 
     * @param {string} role 
     */
    setFrontendRole: (email, role) => {
        localStorage.setItem(`frontend_role_${email}`, role);
    },

    /**
     * Check if a JWT is still valid (basic expiry check)
     * @param {string} jwt 
     * @returns {boolean}
     */
    isJWTValid: (jwt) => {
        if (!jwt) return false;
        try {
            const payload = JSON.parse(atob(jwt.split('.')[1]));
            return payload.exp * 1000 > Date.now();
        } catch {
            return false;
        }
    },
};

export default authService;
