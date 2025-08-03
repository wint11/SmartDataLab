/**
 * 应用程序常量配置
 * @fileoverview 定义应用程序中使用的所有常量
 */

// 应用程序配置
const APP_CONFIG = {
    name: '自动化数据集测试分析工具',
    version: '1.0.0',
    author: 'Developer',
    description: '用于自动化数据集测试和分析的工具'
};

// API 配置
const API_CONFIG = {
    baseURL: '/api',
    timeout: 30000,
    retryAttempts: 3,
    retryDelay: 1000
};

// 文件上传配置
const UPLOAD_CONFIG = {
    maxFileSize: 100 * 1024 * 1024, // 100MB
    maxFiles: 10,
    allowedTypes: [
        'text/csv',
        'application/json',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/plain'
    ],
    allowedExtensions: ['.csv', '.json', '.xlsx', '.xls', '.txt'],
    chunkSize: 1024 * 1024 // 1MB chunks for large file upload
};

// 数据分析配置
const ANALYSIS_CONFIG = {
    maxDataPoints: 10000,
    defaultChartType: 'line',
    supportedChartTypes: ['line', 'bar', 'pie', 'scatter', 'histogram'],
    defaultSampleSize: 1000,
    maxProcessingTime: 300000 // 5 minutes
};

// UI 配置
const UI_CONFIG = {
    themes: {
        light: 'light',
        dark: 'dark',
        highContrast: 'high-contrast'
    },
    languages: {
        'zh-CN': '中文',
        'en-US': 'English'
    },
    defaultTheme: 'light',
    defaultLanguage: 'zh-CN',
    animationDuration: 300,
    debounceDelay: 300,
    tooltipDelay: 500
};

// 本地存储键名
const STORAGE_KEYS = {
    theme: 'app_theme',
    language: 'app_language',
    userPreferences: 'user_preferences',
    uploadedFiles: 'uploaded_files',
    analysisHistory: 'analysis_history',
    reports: 'reports',
    settings: 'app_settings'
};

// 事件名称
const EVENTS = {
    // 导航事件
    NAVIGATION_CHANGE: 'navigation:change',
    
    // 文件上传事件
    FILE_UPLOAD_START: 'file:upload:start',
    FILE_UPLOAD_PROGRESS: 'file:upload:progress',
    FILE_UPLOAD_SUCCESS: 'file:upload:success',
    FILE_UPLOAD_ERROR: 'file:upload:error',
    FILE_UPLOAD_COMPLETE: 'file:upload:complete',
    
    // 数据分析事件
    ANALYSIS_START: 'analysis:start',
    ANALYSIS_PROGRESS: 'analysis:progress',
    ANALYSIS_SUCCESS: 'analysis:success',
    ANALYSIS_ERROR: 'analysis:error',
    ANALYSIS_COMPLETE: 'analysis:complete',
    
    // 主题事件
    THEME_CHANGE: 'theme:change',
    
    // 语言事件
    LANGUAGE_CHANGE: 'language:change',
    
    // 通用事件
    LOADING_START: 'loading:start',
    LOADING_END: 'loading:end',
    ERROR_OCCURRED: 'error:occurred',
    SUCCESS_MESSAGE: 'success:message'
};

// 错误消息
const ERROR_MESSAGES = {
    // 文件上传错误
    FILE_TOO_LARGE: '文件大小超过限制',
    FILE_TYPE_NOT_SUPPORTED: '不支持的文件类型',
    TOO_MANY_FILES: '文件数量超过限制',
    UPLOAD_FAILED: '文件上传失败',
    
    // 数据分析错误
    ANALYSIS_FAILED: '数据分析失败',
    INVALID_DATA_FORMAT: '数据格式无效',
    INSUFFICIENT_DATA: '数据量不足',
    PROCESSING_TIMEOUT: '处理超时',
    
    // 网络错误
    NETWORK_ERROR: '网络连接错误',
    SERVER_ERROR: '服务器错误',
    REQUEST_TIMEOUT: '请求超时',
    
    // 通用错误
    UNKNOWN_ERROR: '未知错误',
    OPERATION_CANCELLED: '操作已取消',
    PERMISSION_DENIED: '权限不足'
};

// 成功消息
const SUCCESS_MESSAGES = {
    FILE_UPLOADED: '文件上传成功',
    ANALYSIS_COMPLETED: '分析完成',
    REPORT_GENERATED: '报告生成成功',
    SETTINGS_SAVED: '设置保存成功',
    DATA_EXPORTED: '数据导出成功'
};

// 状态常量
const STATUS = {
    IDLE: 'idle',
    LOADING: 'loading',
    SUCCESS: 'success',
    ERROR: 'error',
    PROCESSING: 'processing',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
};

// 数据类型
const DATA_TYPES = {
    STRING: 'string',
    NUMBER: 'number',
    BOOLEAN: 'boolean',
    DATE: 'date',
    ARRAY: 'array',
    OBJECT: 'object',
    NULL: 'null',
    UNDEFINED: 'undefined'
};

// 图表配置
const CHART_CONFIG = {
    colors: {
        primary: '#2563eb',
        secondary: '#64748b',
        success: '#10b981',
        warning: '#f59e0b',
        error: '#ef4444',
        info: '#3b82f6'
    },
    defaultOptions: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top'
            },
            tooltip: {
                mode: 'index',
                intersect: false
            }
        },
        scales: {
            x: {
                display: true,
                grid: {
                    display: true
                }
            },
            y: {
                display: true,
                grid: {
                    display: true
                }
            }
        }
    }
};

// 正则表达式
const REGEX_PATTERNS = {
    EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    PHONE: /^[\+]?[1-9][\d]{0,15}$/,
    URL: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/,
    NUMBER: /^-?\d*\.?\d+$/,
    INTEGER: /^-?\d+$/,
    POSITIVE_NUMBER: /^\d*\.?\d+$/,
    POSITIVE_INTEGER: /^\d+$/
};

// 导出所有常量
if (typeof module !== 'undefined' && module.exports) {
    // Node.js 环境
    module.exports = {
        APP_CONFIG,
        API_CONFIG,
        UPLOAD_CONFIG,
        ANALYSIS_CONFIG,
        UI_CONFIG,
        STORAGE_KEYS,
        EVENTS,
        ERROR_MESSAGES,
        SUCCESS_MESSAGES,
        STATUS,
        DATA_TYPES,
        CHART_CONFIG,
        REGEX_PATTERNS
    };
} else {
    // 浏览器环境
    window.APP_CONFIG = APP_CONFIG;
    window.API_CONFIG = API_CONFIG;
    window.UPLOAD_CONFIG = UPLOAD_CONFIG;
    window.ANALYSIS_CONFIG = ANALYSIS_CONFIG;
    window.UI_CONFIG = UI_CONFIG;
    window.STORAGE_KEYS = STORAGE_KEYS;
    window.EVENTS = EVENTS;
    window.ERROR_MESSAGES = ERROR_MESSAGES;
    window.SUCCESS_MESSAGES = SUCCESS_MESSAGES;
    window.STATUS = STATUS;
    window.DATA_TYPES = DATA_TYPES;
    window.CHART_CONFIG = CHART_CONFIG;
    window.REGEX_PATTERNS = REGEX_PATTERNS;
}