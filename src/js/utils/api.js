/**
 * API 工具类
 * @fileoverview 处理所有HTTP请求和API通信
 */

/**
 * HTTP 客户端类
 */
class HTTPClient {
    constructor(baseURL = API_CONFIG.baseURL, options = {}) {
        this.baseURL = baseURL;
        this.timeout = options.timeout || API_CONFIG.timeout;
        this.retryAttempts = options.retryAttempts || API_CONFIG.retryAttempts;
        this.retryDelay = options.retryDelay || API_CONFIG.retryDelay;
        this.interceptors = {
            request: [],
            response: []
        };
    }

    /**
     * 添加请求拦截器
     * @param {Function} interceptor - 拦截器函数
     */
    addRequestInterceptor(interceptor) {
        this.interceptors.request.push(interceptor);
    }

    /**
     * 添加响应拦截器
     * @param {Function} interceptor - 拦截器函数
     */
    addResponseInterceptor(interceptor) {
        this.interceptors.response.push(interceptor);
    }

    /**
     * 应用请求拦截器
     * @param {Object} config - 请求配置
     * @returns {Object}
     */
    async applyRequestInterceptors(config) {
        let modifiedConfig = { ...config };
        
        for (const interceptor of this.interceptors.request) {
            try {
                modifiedConfig = await interceptor(modifiedConfig);
            } catch (error) {
                console.error('请求拦截器错误:', error);
            }
        }
        
        return modifiedConfig;
    }

    /**
     * 应用响应拦截器
     * @param {Response} response - 响应对象
     * @returns {Response}
     */
    async applyResponseInterceptors(response) {
        let modifiedResponse = response;
        
        for (const interceptor of this.interceptors.response) {
            try {
                modifiedResponse = await interceptor(modifiedResponse);
            } catch (error) {
                console.error('响应拦截器错误:', error);
            }
        }
        
        return modifiedResponse;
    }

    /**
     * 构建完整URL
     * @param {string} url - 相对URL
     * @returns {string}
     */
    buildURL(url) {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            return url;
        }
        return `${this.baseURL}${url.startsWith('/') ? url : '/' + url}`;
    }

    /**
     * 创建请求配置
     * @param {string} method - HTTP方法
     * @param {string} url - URL
     * @param {Object} options - 选项
     * @returns {Object}
     */
    createRequestConfig(method, url, options = {}) {
        const config = {
            method: method.toUpperCase(),
            url: this.buildURL(url),
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        // 添加请求体
        if (options.data && ['POST', 'PUT', 'PATCH'].includes(config.method)) {
            if (options.data instanceof FormData) {
                delete config.headers['Content-Type']; // 让浏览器自动设置
                config.body = options.data;
            } else {
                config.body = JSON.stringify(options.data);
            }
        }

        // 添加查询参数
        if (options.params) {
            const url = new URL(config.url);
            Object.entries(options.params).forEach(([key, value]) => {
                url.searchParams.append(key, value);
            });
            config.url = url.toString();
        }

        return config;
    }

    /**
     * 执行HTTP请求
     * @param {Object} config - 请求配置
     * @returns {Promise}
     */
    async executeRequest(config) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        try {
            const modifiedConfig = await this.applyRequestInterceptors(config);
            
            const response = await fetch(modifiedConfig.url, {
                ...modifiedConfig,
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            const processedResponse = await this.applyResponseInterceptors(response);
            
            if (!processedResponse.ok) {
                throw new Error(`HTTP ${processedResponse.status}: ${processedResponse.statusText}`);
            }

            return processedResponse;
        } catch (error) {
            clearTimeout(timeoutId);
            
            if (error.name === 'AbortError') {
                throw new Error(ERROR_MESSAGES.REQUEST_TIMEOUT);
            }
            
            throw error;
        }
    }

    /**
     * 重试请求
     * @param {Object} config - 请求配置
     * @param {number} attempt - 当前尝试次数
     * @returns {Promise}
     */
    async retryRequest(config, attempt = 0) {
        try {
            return await this.executeRequest(config);
        } catch (error) {
            if (attempt < this.retryAttempts) {
                await TimeUtils.delay(this.retryDelay * Math.pow(2, attempt));
                return this.retryRequest(config, attempt + 1);
            }
            throw error;
        }
    }

    /**
     * 发送请求
     * @param {string} method - HTTP方法
     * @param {string} url - URL
     * @param {Object} options - 选项
     * @returns {Promise}
     */
    async request(method, url, options = {}) {
        const config = this.createRequestConfig(method, url, options);
        
        try {
            const response = await this.retryRequest(config);
            
            // 根据响应类型解析数据
            const contentType = response.headers.get('content-type');
            
            if (contentType && contentType.includes('application/json')) {
                const data = await response.json();
                return { data, response };
            } else if (contentType && contentType.includes('text/')) {
                const data = await response.text();
                return { data, response };
            } else {
                const data = await response.blob();
                return { data, response };
            }
        } catch (error) {
            console.error(`API请求失败 (${method} ${url}):`, error);
            throw error;
        }
    }

    /**
     * GET 请求
     * @param {string} url - URL
     * @param {Object} options - 选项
     * @returns {Promise}
     */
    get(url, options = {}) {
        return this.request('GET', url, options);
    }

    /**
     * POST 请求
     * @param {string} url - URL
     * @param {*} data - 数据
     * @param {Object} options - 选项
     * @returns {Promise}
     */
    post(url, data = null, options = {}) {
        return this.request('POST', url, { ...options, data });
    }

    /**
     * PUT 请求
     * @param {string} url - URL
     * @param {*} data - 数据
     * @param {Object} options - 选项
     * @returns {Promise}
     */
    put(url, data = null, options = {}) {
        return this.request('PUT', url, { ...options, data });
    }

    /**
     * PATCH 请求
     * @param {string} url - URL
     * @param {*} data - 数据
     * @param {Object} options - 选项
     * @returns {Promise}
     */
    patch(url, data = null, options = {}) {
        return this.request('PATCH', url, { ...options, data });
    }

    /**
     * DELETE 请求
     * @param {string} url - URL
     * @param {Object} options - 选项
     * @returns {Promise}
     */
    delete(url, options = {}) {
        return this.request('DELETE', url, options);
    }
}

/**
 * API 服务类
 */
class APIService {
    constructor() {
        this.client = new HTTPClient();
        this.setupInterceptors();
    }

    /**
     * 设置拦截器
     */
    setupInterceptors() {
        // 请求拦截器 - 添加认证token
        this.client.addRequestInterceptor((config) => {
            const token = StorageUtils.getItem('auth_token');
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
            return config;
        });

        // 响应拦截器 - 处理错误
        this.client.addResponseInterceptor((response) => {
            if (response.status === 401) {
                // 清除认证信息
                StorageUtils.removeItem('auth_token');
                // 可以触发登录事件
                window.dispatchEvent(new CustomEvent(EVENTS.ERROR_OCCURRED, {
                    detail: { message: ERROR_MESSAGES.PERMISSION_DENIED }
                }));
            }
            return response;
        });
    }

    /**
     * 上传文件
     * @param {File} file - 文件对象
     * @param {Function} onProgress - 进度回调
     * @returns {Promise}
     */
    async uploadFile(file, onProgress = null) {
        const formData = new FormData();
        formData.append('file', file);

        try {
            // 如果支持进度监听
            if (onProgress && typeof onProgress === 'function') {
                return new Promise((resolve, reject) => {
                    const xhr = new XMLHttpRequest();
                    
                    xhr.upload.addEventListener('progress', (event) => {
                        if (event.lengthComputable) {
                            const progress = (event.loaded / event.total) * 100;
                            onProgress(progress);
                        }
                    });
                    
                    xhr.addEventListener('load', () => {
                        if (xhr.status >= 200 && xhr.status < 300) {
                            try {
                                const data = JSON.parse(xhr.responseText);
                                resolve({ data, response: xhr });
                            } catch (error) {
                                resolve({ data: xhr.responseText, response: xhr });
                            }
                        } else {
                            reject(new Error(`HTTP ${xhr.status}: ${xhr.statusText}`));
                        }
                    });
                    
                    xhr.addEventListener('error', () => {
                        reject(new Error(ERROR_MESSAGES.NETWORK_ERROR));
                    });
                    
                    xhr.open('POST', this.client.buildURL('/upload'));
                    
                    // 添加认证头
                    const token = StorageUtils.getItem('auth_token');
                    if (token) {
                        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                    }
                    
                    xhr.send(formData);
                });
            } else {
                return await this.client.post('/upload', formData);
            }
        } catch (error) {
            console.error('文件上传失败:', error);
            throw error;
        }
    }

    /**
     * 批量上传文件
     * @param {FileList|Array} files - 文件列表
     * @param {Function} onProgress - 进度回调
     * @returns {Promise}
     */
    async uploadFiles(files, onProgress = null) {
        const fileArray = Array.from(files);
        const results = [];
        
        for (let i = 0; i < fileArray.length; i++) {
            const file = fileArray[i];
            
            try {
                const result = await this.uploadFile(file, (progress) => {
                    if (onProgress) {
                        const totalProgress = ((i / fileArray.length) + (progress / 100 / fileArray.length)) * 100;
                        onProgress(totalProgress, i, file);
                    }
                });
                
                results.push({ file, result, success: true });
            } catch (error) {
                results.push({ file, error, success: false });
            }
        }
        
        return results;
    }

    /**
     * 获取数据集列表
     * @param {Object} params - 查询参数
     * @returns {Promise}
     */
    async getDatasets(params = {}) {
        return await this.client.get('/datasets', { params });
    }

    /**
     * 获取数据集详情
     * @param {string} id - 数据集ID
     * @returns {Promise}
     */
    async getDataset(id) {
        return await this.client.get(`/datasets/${id}`);
    }

    /**
     * 删除数据集
     * @param {string} id - 数据集ID
     * @returns {Promise}
     */
    async deleteDataset(id) {
        return await this.client.delete(`/datasets/${id}`);
    }

    /**
     * 开始数据分析
     * @param {string} datasetId - 数据集ID
     * @param {Object} options - 分析选项
     * @returns {Promise}
     */
    async startAnalysis(datasetId, options = {}) {
        return await this.client.post('/analysis/start', {
            datasetId,
            ...options
        });
    }

    /**
     * 获取分析结果
     * @param {string} analysisId - 分析ID
     * @returns {Promise}
     */
    async getAnalysisResult(analysisId) {
        return await this.client.get(`/analysis/${analysisId}`);
    }

    /**
     * 获取分析历史
     * @param {Object} params - 查询参数
     * @returns {Promise}
     */
    async getAnalysisHistory(params = {}) {
        return await this.client.get('/analysis/history', { params });
    }

    /**
     * 生成报告
     * @param {string} analysisId - 分析ID
     * @param {Object} options - 报告选项
     * @returns {Promise}
     */
    async generateReport(analysisId, options = {}) {
        return await this.client.post('/reports/generate', {
            analysisId,
            ...options
        });
    }

    /**
     * 获取报告列表
     * @param {Object} params - 查询参数
     * @returns {Promise}
     */
    async getReports(params = {}) {
        return await this.client.get('/reports', { params });
    }

    /**
     * 下载报告
     * @param {string} reportId - 报告ID
     * @param {string} format - 格式
     * @returns {Promise}
     */
    async downloadReport(reportId, format = 'pdf') {
        return await this.client.get(`/reports/${reportId}/download`, {
            params: { format }
        });
    }

    /**
     * 获取系统状态
     * @returns {Promise}
     */
    async getSystemStatus() {
        return await this.client.get('/system/status');
    }

    /**
     * 获取用户设置
     * @returns {Promise}
     */
    async getUserSettings() {
        return await this.client.get('/user/settings');
    }

    /**
     * 更新用户设置
     * @param {Object} settings - 设置对象
     * @returns {Promise}
     */
    async updateUserSettings(settings) {
        return await this.client.put('/user/settings', settings);
    }
}

// 创建全局API实例
const api = new APIService();

// 导出API服务
if (typeof module !== 'undefined' && module.exports) {
    // Node.js 环境
    module.exports = {
        HTTPClient,
        APIService,
        api
    };
} else {
    // 浏览器环境
    window.HTTPClient = HTTPClient;
    window.APIService = APIService;
    window.api = api;
}