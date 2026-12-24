import axios from 'axios';

const API_BASE_URL =process.env.REACT_APP_BASE_URL; // Replace with your API base URL

// Administrator-only account registration API
export const registerUser = async (userData) => {
    try {
        const token = localStorage.getItem('token');
        const response = await axios.post(`${API_BASE_URL}api/v1/register`, userData, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;
    } catch (error) {
        const message = error.response?.data?.message || error.message || 'Account registration failed.';
        throw new Error(message);
    }
};

// Login API
export const loginUser = async (credentials) => {
    try {
        const response = await axios.post(`${API_BASE_URL}api/v1/login`, credentials);
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};
