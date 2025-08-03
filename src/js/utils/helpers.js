/**
 * 工具函数库
 * @fileoverview 提供应用程序中使用的通用工具函数
 */

/**
 * DOM 操作工具
 */
const DOMUtils = {
    /**
     * 根据选择器获取元素
     * @param {string} selector - CSS选择器
     * @param {Element} context - 上下文元素
     * @returns {Element|null}
     */
    $(selector, context = document) {
        return context.querySelector(selector);
    },

    /**
     * 根据选择器获取所有元素
     * @param {string} selector - CSS选择器
     * @param {Element} context - 上下文元素
     * @returns {NodeList}
     */
    $$(selector, context = document) {
        return context.querySelectorAll(selector);
    },

    /**
     * 创建元素
     * @param {string} tagName - 标签名
     * @param {Object} attributes - 属性对象
     * @param {string} textContent - 文本内容
     * @returns {Element}
     */
    createElement(tagName, attributes = {}, textContent = '') {
        const element = document.createElement(tagName);
        
        Object.entries(attributes).forEach(([key, value]) => {
            if (key === 'className') {
                element.className = value;
            } else if (key === 'dataset') {
                Object.entries(value).forEach(([dataKey, dataValue]) => {
                    element.dataset[dataKey] = dataValue;
                });
            } else {
                element.setAttribute(key, value);
            }
        });
        
        if (textContent) {
            element.textContent = textContent;
        }
        
        return element;
    },

    /**
     * 添加事件监听器
     * @param {Element|string} element - 元素或选择器
     * @param {string} event - 事件类型
     * @param {Function} handler - 事件处理函数
     * @param {Object} options - 选项
     */
    on(element, event, handler, options = {}) {
        const el = typeof element === 'string' ? this.$(element) : element;
        if (el) {
            el.addEventListener(event, handler, options);
        }
    },

    /**
     * 移除事件监听器
     * @param {Element|string} element - 元素或选择器
     * @param {string} event - 事件类型
     * @param {Function} handler - 事件处理函数
     */
    off(element, event, handler) {
        const el = typeof element === 'string' ? this.$(element) : element;
        if (el) {
            el.removeEventListener(event, handler);
        }
    },

    /**
     * 切换类名
     * @param {Element|string} element - 元素或选择器
     * @param {string} className - 类名
     */
    toggleClass(element, className) {
        const el = typeof element === 'string' ? this.$(element) : element;
        if (el) {
            el.classList.toggle(className);
        }
    },

    /**
     * 添加类名
     * @param {Element|string} element - 元素或选择器
     * @param {string} className - 类名
     */
    addClass(element, className) {
        const el = typeof element === 'string' ? this.$(element) : element;
        if (el) {
            el.classList.add(className);
        }
    },

    /**
     * 移除类名
     * @param {Element|string} element - 元素或选择器
     * @param {string} className - 类名
     */
    removeClass(element, className) {
        const el = typeof element === 'string' ? this.$(element) : element;
        if (el) {
            el.classList.remove(className);
        }
    },

    /**
     * 检查是否包含类名
     * @param {Element|string} element - 元素或选择器
     * @param {string} className - 类名
     * @returns {boolean}
     */
    hasClass(element, className) {
        const el = typeof element === 'string' ? this.$(element) : element;
        return el ? el.classList.contains(className) : false;
    },

    /**
     * DOM 加载完成后执行回调函数
     * @param {Function} callback - 回调函数
     */
    ready(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback);
        } else {
            callback();
        }
    }
};

/**
 * 数据处理工具
 */
const DataUtils = {
    /**
     * 深拷贝对象
     * @param {*} obj - 要拷贝的对象
     * @returns {*}
     */
    deepClone(obj) {
        if (obj === null || typeof obj !== 'object') {
            return obj;
        }
        
        if (obj instanceof Date) {
            return new Date(obj.getTime());
        }
        
        if (obj instanceof Array) {
            return obj.map(item => this.deepClone(item));
        }
        
        if (typeof obj === 'object') {
            const cloned = {};
            Object.keys(obj).forEach(key => {
                cloned[key] = this.deepClone(obj[key]);
            });
            return cloned;
        }
    },

    /**
     * 检查值是否为空
     * @param {*} value - 要检查的值
     * @returns {boolean}
     */
    isEmpty(value) {
        if (value === null || value === undefined) return true;
        if (typeof value === 'string') return value.trim() === '';
        if (Array.isArray(value)) return value.length === 0;
        if (typeof value === 'object') return Object.keys(value).length === 0;
        return false;
    },

    /**
     * 获取数据类型
     * @param {*} value - 要检查的值
     * @returns {string}
     */
    getType(value) {
        if (value === null) return DATA_TYPES.NULL;
        if (value === undefined) return DATA_TYPES.UNDEFINED;
        if (Array.isArray(value)) return DATA_TYPES.ARRAY;
        if (value instanceof Date) return DATA_TYPES.DATE;
        return typeof value;
    },

    /**
     * 格式化数字
     * @param {number} num - 数字
     * @param {number} decimals - 小数位数
     * @returns {string}
     */
    formatNumber(num, decimals = 2) {
        if (isNaN(num)) return '0';
        return Number(num).toFixed(decimals).replace(/\.?0+$/, '');
    },

    /**
     * 格式化文件大小
     * @param {number} bytes - 字节数
     * @returns {string}
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    /**
     * 生成唯一ID
     * @param {string} prefix - 前缀
     * @returns {string}
     */
    generateId(prefix = 'id') {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    },

    /**
     * 深度合并对象
     * @param {Object} target - 目标对象
     * @param {Object} source - 源对象
     * @returns {Object}
     */
    mergeDeep(target, source) {
        const result = this.deepClone(target);
        
        if (!source || typeof source !== 'object') {
            return result;
        }
        
        Object.keys(source).forEach(key => {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                if (result[key] && typeof result[key] === 'object' && !Array.isArray(result[key])) {
                    result[key] = this.mergeDeep(result[key], source[key]);
                } else {
                    result[key] = this.deepClone(source[key]);
                }
            } else {
                result[key] = source[key];
            }
        });
        
        return result;
    },

    /**
     * 数组去重
     * @param {Array} array - 数组
     * @param {string} key - 对象数组的去重键
     * @returns {Array}
     */
    unique(array, key = null) {
        if (!Array.isArray(array)) return [];
        
        if (key) {
            const seen = new Set();
            return array.filter(item => {
                const value = item[key];
                if (seen.has(value)) {
                    return false;
                }
                seen.add(value);
                return true;
            });
        }
        
        return [...new Set(array)];
    },

    /**
     * 数组分组
     * @param {Array} array - 数组
     * @param {string|Function} key - 分组键或函数
     * @returns {Object}
     */
    groupBy(array, key) {
        if (!Array.isArray(array)) return {};
        
        return array.reduce((groups, item) => {
            const groupKey = typeof key === 'function' ? key(item) : item[key];
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(item);
            return groups;
        }, {});
    }
};

/**
 * 时间工具
 */
const TimeUtils = {
    /**
     * 格式化日期
     * @param {Date|string|number} date - 日期
     * @param {string} format - 格式字符串
     * @returns {string}
     */
    formatDate(date, format = 'YYYY-MM-DD HH:mm:ss') {
        const d = new Date(date);
        if (isNaN(d.getTime())) return '';
        
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');
        
        return format
            .replace('YYYY', year)
            .replace('MM', month)
            .replace('DD', day)
            .replace('HH', hours)
            .replace('mm', minutes)
            .replace('ss', seconds);
    },

    /**
     * 获取相对时间
     * @param {Date|string|number} date - 日期
     * @returns {string}
     */
    getRelativeTime(date) {
        const now = new Date();
        const target = new Date(date);
        const diff = now.getTime() - target.getTime();
        
        const minute = 60 * 1000;
        const hour = minute * 60;
        const day = hour * 24;
        const week = day * 7;
        const month = day * 30;
        const year = day * 365;
        
        if (diff < minute) {
            return '刚刚';
        } else if (diff < hour) {
            return `${Math.floor(diff / minute)}分钟前`;
        } else if (diff < day) {
            return `${Math.floor(diff / hour)}小时前`;
        } else if (diff < week) {
            return `${Math.floor(diff / day)}天前`;
        } else if (diff < month) {
            return `${Math.floor(diff / week)}周前`;
        } else if (diff < year) {
            return `${Math.floor(diff / month)}个月前`;
        } else {
            return `${Math.floor(diff / year)}年前`;
        }
    },

    /**
     * 延迟执行
     * @param {number} ms - 毫秒数
     * @returns {Promise}
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    },

    /**
     * 防抖函数
     * @param {Function} func - 要防抖的函数
     * @param {number} wait - 等待时间
     * @returns {Function}
     */
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    /**
     * 节流函数
     * @param {Function} func - 要节流的函数
     * @param {number} limit - 限制时间
     * @returns {Function}
     */
    throttle(func, limit) {
        let inThrottle;
        return function executedFunction(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
};

/**
 * 存储工具
 */
const StorageUtils = {
    /**
     * 设置本地存储
     * @param {string} key - 键
     * @param {*} value - 值
     */
    setItem(key, value) {
        try {
            const jsonString = JSON.stringify(value);
            localStorage.setItem(key, jsonString);
            this.setItemTimestamp(key); // 设置时间戳
        } catch (error) {
            if (error.name === 'QuotaExceededError') {
                console.warn('存储空间不足，尝试清理旧数据...');
                this.cleanupStorage();
                try {
                    // 重试存储，如果还是失败则压缩数据
                    const jsonString = JSON.stringify(value);
                    localStorage.setItem(key, jsonString);
                    this.setItemTimestamp(key);
                } catch (retryError) {
                    console.warn('存储空间仍然不足，压缩数据后重试...');
                    this.setItemCompressed(key, value);
                }
            } else {
                console.error('设置本地存储失败:', error);
                throw error;
            }
        }
    },

    /**
     * 获取本地存储
     * @param {string} key - 键
     * @param {*} defaultValue - 默认值
     * @returns {*}
     */
    getItem(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : defaultValue;
        } catch (error) {
            console.error('获取本地存储失败:', error);
            return defaultValue;
        }
    },

    /**
     * 移除本地存储
     * @param {string} key - 键
     */
    removeItem(key) {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error('移除本地存储失败:', error);
        }
    },

    /**
     * 清空本地存储
     */
    clear() {
        try {
            localStorage.clear();
        } catch (error) {
            console.error('清空本地存储失败:', error);
        }
    },

    /**
     * 清理存储空间
     */
    cleanupStorage() {
        try {
            // 获取所有存储项的大小信息
            const storageItems = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                const value = localStorage.getItem(key);
                storageItems.push({
                    key,
                    size: value ? value.length : 0,
                    timestamp: this.getItemTimestamp(key)
                });
            }

            // 按时间戳排序，删除最旧的数据
            storageItems.sort((a, b) => a.timestamp - b.timestamp);
            
            // 删除最旧的25%数据
            const itemsToDelete = Math.ceil(storageItems.length * 0.25);
            for (let i = 0; i < itemsToDelete; i++) {
                const item = storageItems[i];
                if (item.key !== 'uploaded_files') { // 保护重要数据
                    localStorage.removeItem(item.key);
                }
            }
            
            // 已清理存储项
        } catch (error) {
            console.error('清理存储失败:', error);
        }
    },

    /**
     * 压缩存储数据
     */
    setItemCompressed(key, value) {
        try {
            let compressedValue = value;
            
            // 如果是文件数据，进一步压缩
            if (key === 'uploaded_files' && Array.isArray(value)) {
                compressedValue = value.map(file => ({
                    id: file.id,
                    name: file.name,
                    size: file.size,
                    status: file.status,
                    formatConfirmed: file.formatConfirmed,
                    format: {
                        isValid: file.format?.isValid || false,
                        statistics: file.format?.statistics || { totalRecords: 0, validRecords: 0 },
                        errors: file.format?.errors?.slice(0, 3) || [] // 只保留前3个错误
                    },
                    // 不保存完整内容，只保存基本信息
                    content: file.content ? file.content.substring(0, 500) : ''
                }));
            }
            
            localStorage.setItem(key, JSON.stringify(compressedValue));
            // 数据已压缩存储
        } catch (error) {
            console.error('压缩存储失败:', error);
            // 如果压缩存储也失败，则显示用户友好的错误信息
            if (typeof window !== 'undefined' && window.app) {
                window.app.showAlert('warning', '存储空间不足，部分数据可能无法保存。建议清理浏览器缓存或删除不需要的文件。');
            }
        }
    },

    /**
     * 获取存储项的时间戳
     */
    getItemTimestamp(key) {
        try {
            const item = localStorage.getItem(key + '_timestamp');
            return item ? parseInt(item) : Date.now();
        } catch (error) {
            return Date.now();
        }
    },

    /**
     * 设置存储项的时间戳
     */
    setItemTimestamp(key) {
        try {
            localStorage.setItem(key + '_timestamp', Date.now().toString());
        } catch (error) {
            // 忽略时间戳设置失败
        }
    },

    /**
     * 获取存储使用情况
     */
    getStorageUsage() {
        try {
            let totalSize = 0;
            const items = [];
            
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                const value = localStorage.getItem(key);
                const size = value ? value.length : 0;
                totalSize += size;
                
                if (!key.endsWith('_timestamp')) {
                    items.push({ key, size });
                }
            }
            
            // 估算存储限制（通常为5-10MB）
            const estimatedLimit = 5 * 1024 * 1024; // 5MB
            const usagePercent = (totalSize / estimatedLimit) * 100;
            
            return {
                totalSize,
                estimatedLimit,
                usagePercent: Math.min(usagePercent, 100),
                items: items.sort((a, b) => b.size - a.size)
            };
        } catch (error) {
            console.error('获取存储使用情况失败:', error);
            return {
                totalSize: 0,
                estimatedLimit: 5 * 1024 * 1024,
                usagePercent: 0,
                items: []
            };
        }
    },

    /**
     * 格式化字节大小
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
};

/**
 * 验证工具
 */
const ValidationUtils = {
    /**
     * 验证邮箱
     * @param {string} email - 邮箱地址
     * @returns {boolean}
     */
    isEmail(email) {
        return REGEX_PATTERNS.EMAIL.test(email);
    },

    /**
     * 验证URL
     * @param {string} url - URL地址
     * @returns {boolean}
     */
    isURL(url) {
        return REGEX_PATTERNS.URL.test(url);
    },

    /**
     * 验证数字
     * @param {*} value - 值
     * @returns {boolean}
     */
    isNumber(value) {
        return !isNaN(value) && isFinite(value);
    },

    /**
     * 验证整数
     * @param {*} value - 值
     * @returns {boolean}
     */
    isInteger(value) {
        return Number.isInteger(Number(value));
    },

    /**
     * 验证文件类型
     * @param {File} file - 文件对象
     * @param {Array} allowedTypes - 允许的类型
     * @returns {boolean}
     */
    isValidFileType(file, allowedTypes = UPLOAD_CONFIG.allowedTypes) {
        return allowedTypes.includes(file.type) || 
               allowedTypes.some(type => file.name.toLowerCase().endsWith(type.replace('*', '')));
    },

    /**
     * 验证文件大小
     * @param {File} file - 文件对象
     * @param {number} maxSize - 最大大小（字节）
     * @returns {boolean}
     */
    isValidFileSize(file, maxSize = UPLOAD_CONFIG.maxFileSize) {
        return file.size <= maxSize;
    }
};

/**
 * 事件发射器
 */
class EventEmitter {
    constructor() {
        this.events = {};
    }

    /**
     * 监听事件
     * @param {string} event - 事件名
     * @param {Function} callback - 回调函数
     */
    on(event, callback) {
        if (!this.events[event]) {
            this.events[event] = [];
        }
        this.events[event].push(callback);
    }

    /**
     * 移除事件监听
     * @param {string} event - 事件名
     * @param {Function} callback - 回调函数
     */
    off(event, callback) {
        if (!this.events[event]) return;
        
        this.events[event] = this.events[event].filter(cb => cb !== callback);
    }

    /**
     * 触发事件
     * @param {string} event - 事件名
     * @param {...*} args - 参数
     */
    emit(event, ...args) {
        if (!this.events[event]) return;
        
        this.events[event].forEach(callback => {
            try {
                callback(...args);
            } catch (error) {
                console.error(`事件处理错误 (${event}):`, error);
            }
        });
    }

    /**
     * 一次性事件监听
     * @param {string} event - 事件名
     * @param {Function} callback - 回调函数
     */
    once(event, callback) {
        const onceCallback = (...args) => {
            callback(...args);
            this.off(event, onceCallback);
        };
        this.on(event, onceCallback);
    }
}

// 导出工具函数
if (typeof module !== 'undefined' && module.exports) {
    // Node.js 环境
    module.exports = {
        DOMUtils,
        DataUtils,
        TimeUtils,
        StorageUtils,
        ValidationUtils,
        EventEmitter
    };
} else {
    // 浏览器环境
    window.DOMUtils = DOMUtils;
    window.DataUtils = DataUtils;
    window.TimeUtils = TimeUtils;
    window.StorageUtils = StorageUtils;
    window.ValidationUtils = ValidationUtils;
    window.EventEmitter = EventEmitter;
}