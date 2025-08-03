/**
 * 设置组件
 * @fileoverview 处理应用程序设置和用户偏好配置
 */

class SettingsComponent {
    constructor() {
        this.settings = {};
        this.defaultSettings = {
            // 界面设置
            ui: {
                theme: 'light', // light, dark, auto
                language: 'zh-CN', // zh-CN, en-US
                fontSize: 'medium', // small, medium, large
                compactMode: false,
                showAnimations: true,
                autoSave: true
            },
            // 文件上传设置
            upload: {
                maxFileSize: 100, // MB
                maxFiles: 50,
                allowedExtensions: ['.txt'],
                autoValidation: true,
                showPreview: true,
                batchProcessing: true
            },
            // 数据分析设置
            analysis: {
                autoStart: false,
                showProgress: true,
                detailedLogging: false,
                cacheResults: true,
                parallelProcessing: true,
                maxRecordsPerBatch: 10000
            },
            // 报告设置
            report: {
                defaultTemplate: 'summary',
                includeCharts: true,
                includeRawData: false,
                autoExport: false,
                exportFormat: 'html',
                chartTheme: 'default'
            },
            // 数据存储设置
            storage: {
                autoCleanup: true,
                maxStorageSize: 500, // MB
                retentionDays: 30,
                backupEnabled: false,
                compressionEnabled: true
            },
            // 性能设置
            performance: {
                enableWorkers: true,
                maxWorkers: 4,
                chunkSize: 1000,
                memoryLimit: 512, // MB
                enableCaching: true,
                cacheSize: 100 // MB
            },
            // 通知设置
            notifications: {
                enabled: true,
                showSuccess: true,
                showWarnings: true,
                showErrors: true,
                autoHide: true,
                hideDelay: 5000,
                sound: false
            },
            // 导出设置
            export: {
                defaultFormat: 'html',
                includeMetadata: true,
                compressFiles: false,
                timestampFiles: true,
                customNaming: false,
                namingPattern: '{name}_{date}'
            }
        };
        this.eventEmitter = new EventEmitter();
        this.init();
    }

    /**
     * 初始化组件
     */
    init() {
        this.loadSettings();
        this.bindEvents();
        this.applySettings();
        this.updateUI();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 设置表单提交
        DOMUtils.on(document, 'submit', (e) => {
            if (e.target.id === 'settings-form') {
                e.preventDefault();
                this.saveSettingsFromForm();
            }
        });

        // 设置项变化
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.classList.contains('setting-input')) {
                this.handleSettingChange(e.target);
            }
        });

        // 重置设置
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('reset-settings-btn')) {
                this.resetSettings();
            }
        });

        // 导入设置
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('import-settings-btn')) {
                this.importSettings();
            }
        });

        // 导出设置
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('export-settings-btn')) {
                this.exportSettings();
            }
        });

        // 清理数据
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('cleanup-data-btn')) {
                this.cleanupData();
            }
        });

        // 主题切换
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.id === 'theme-select') {
                this.changeTheme(e.target.value);
            }
        });

        // 语言切换
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.id === 'language-select') {
                this.changeLanguage(e.target.value);
            }
        });
    }

    /**
     * 处理设置变化
     * @param {Element} input - 输入元素
     */
    handleSettingChange(input) {
        const path = input.dataset.settingPath;
        if (!path) return;

        let value = input.value;
        
        // 根据输入类型转换值
        if (input.type === 'checkbox') {
            value = input.checked;
        } else if (input.type === 'number') {
            value = parseFloat(value);
        } else if (input.type === 'range') {
            value = parseFloat(value);
        }

        // 更新设置
        this.setSetting(path, value);
        
        // 如果启用了自动保存，立即保存
        if (this.getSetting('ui.autoSave')) {
            this.saveSettings();
        }

        // 应用设置变化
        this.applySettingChange(path, value);
    }

    /**
     * 应用设置变化
     * @param {string} path - 设置路径
     * @param {*} value - 设置值
     */
    applySettingChange(path, value) {
        switch (path) {
            case 'ui.theme':
                this.changeTheme(value);
                break;
            case 'ui.language':
                this.changeLanguage(value);
                break;
            case 'ui.fontSize':
                this.changeFontSize(value);
                break;
            case 'ui.compactMode':
                this.toggleCompactMode(value);
                break;
            case 'ui.showAnimations':
                this.toggleAnimations(value);
                break;
            default:
                // 触发设置变化事件
                this.eventEmitter.emit(EVENTS.SETTING_CHANGED, { path, value });
        }
    }

    /**
     * 获取设置值
     * @param {string} path - 设置路径，如 'ui.theme'
     * @returns {*}
     */
    getSetting(path) {
        const keys = path.split('.');
        let value = this.settings;
        
        for (const key of keys) {
            if (value && typeof value === 'object' && key in value) {
                value = value[key];
            } else {
                // 如果设置不存在，返回默认值
                return this.getDefaultSetting(path);
            }
        }
        
        return value;
    }

    /**
     * 设置值
     * @param {string} path - 设置路径
     * @param {*} value - 设置值
     */
    setSetting(path, value) {
        const keys = path.split('.');
        let current = this.settings;
        
        // 确保路径存在
        for (let i = 0; i < keys.length - 1; i++) {
            const key = keys[i];
            if (!current[key] || typeof current[key] !== 'object') {
                current[key] = {};
            }
            current = current[key];
        }
        
        // 设置最终值
        current[keys[keys.length - 1]] = value;
    }

    /**
     * 获取默认设置值
     * @param {string} path - 设置路径
     * @returns {*}
     */
    getDefaultSetting(path) {
        const keys = path.split('.');
        let value = this.defaultSettings;
        
        for (const key of keys) {
            if (value && typeof value === 'object' && key in value) {
                value = value[key];
            } else {
                return undefined;
            }
        }
        
        return value;
    }

    /**
     * 获取所有设置
     * @returns {Object}
     */
    getAllSettings() {
        return { ...this.settings };
    }

    /**
     * 设置所有设置
     * @param {Object} settings - 设置对象
     */
    setAllSettings(settings) {
        this.settings = { ...settings };
        this.applySettings();
        this.updateUI();
    }

    /**
     * 重置设置为默认值
     */
    resetSettings() {
        if (confirm('确定要重置所有设置为默认值吗？此操作不可撤销。')) {
            this.settings = DataUtils.deepClone(this.defaultSettings);
            this.saveSettings();
            this.applySettings();
            this.updateUI();
            this.showAlert('success', '设置已重置为默认值');
            
            // 触发设置重置事件
            this.eventEmitter.emit(EVENTS.SETTINGS_RESET);
        }
    }

    /**
     * 从表单保存设置
     */
    saveSettingsFromForm() {
        const form = DOMUtils.$('#settings-form');
        if (!form) return;

        const inputs = form.querySelectorAll('.setting-input');
        
        inputs.forEach(input => {
            const path = input.dataset.settingPath;
            if (!path) return;

            let value = input.value;
            
            if (input.type === 'checkbox') {
                value = input.checked;
            } else if (input.type === 'number' || input.type === 'range') {
                value = parseFloat(value);
            }

            this.setSetting(path, value);
        });

        this.saveSettings();
        this.applySettings();
        this.showAlert('success', '设置保存成功');
        
        // 触发设置保存事件
        this.eventEmitter.emit(EVENTS.SETTINGS_SAVED, this.settings);
    }

    /**
     * 应用所有设置
     */
    applySettings() {
        // 应用主题
        this.changeTheme(this.getSetting('ui.theme'));
        
        // 应用字体大小
        this.changeFontSize(this.getSetting('ui.fontSize'));
        
        // 应用紧凑模式
        this.toggleCompactMode(this.getSetting('ui.compactMode'));
        
        // 应用动画设置
        this.toggleAnimations(this.getSetting('ui.showAnimations'));
        
        // 触发设置应用事件
        this.eventEmitter.emit(EVENTS.SETTINGS_APPLIED, this.settings);
    }

    /**
     * 更改主题
     * @param {string} theme - 主题名称
     */
    changeTheme(theme) {
        const body = document.body;
        
        // 移除现有主题类
        body.classList.remove('theme-light', 'theme-dark', 'theme-auto');
        
        if (theme === 'auto') {
            // 自动主题：根据系统偏好
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            body.classList.add(prefersDark ? 'theme-dark' : 'theme-light');
            
            // 监听系统主题变化
            if (!this.themeMediaQuery) {
                this.themeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
                this.themeMediaQuery.addEventListener('change', (e) => {
                    if (this.getSetting('ui.theme') === 'auto') {
                        body.classList.remove('theme-light', 'theme-dark');
                        body.classList.add(e.matches ? 'theme-dark' : 'theme-light');
                    }
                });
            }
        } else {
            body.classList.add(`theme-${theme}`);
        }
        
        // 更新设置
        this.setSetting('ui.theme', theme);
    }

    /**
     * 更改语言
     * @param {string} language - 语言代码
     */
    changeLanguage(language) {
        document.documentElement.lang = language;
        this.setSetting('ui.language', language);
        
        // 这里可以添加国际化逻辑
        this.eventEmitter.emit(EVENTS.LANGUAGE_CHANGED, language);
    }

    /**
     * 更改字体大小
     * @param {string} size - 字体大小
     */
    changeFontSize(size) {
        const body = document.body;
        body.classList.remove('font-small', 'font-medium', 'font-large');
        body.classList.add(`font-${size}`);
        
        this.setSetting('ui.fontSize', size);
    }

    /**
     * 切换紧凑模式
     * @param {boolean} enabled - 是否启用
     */
    toggleCompactMode(enabled) {
        const body = document.body;
        if (enabled) {
            body.classList.add('compact-mode');
        } else {
            body.classList.remove('compact-mode');
        }
        
        this.setSetting('ui.compactMode', enabled);
    }

    /**
     * 切换动画
     * @param {boolean} enabled - 是否启用
     */
    toggleAnimations(enabled) {
        const body = document.body;
        if (enabled) {
            body.classList.remove('no-animations');
        } else {
            body.classList.add('no-animations');
        }
        
        this.setSetting('ui.showAnimations', enabled);
    }

    /**
     * 导入设置
     */
    importSettings() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        
        DOMUtils.on(input, 'change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            try {
                const text = await file.text();
                const importedSettings = JSON.parse(text);
                
                // 验证设置格式
                if (this.validateSettings(importedSettings)) {
                    this.setAllSettings(importedSettings);
                    this.saveSettings();
                    this.showAlert('success', '设置导入成功');
                    
                    // 触发设置导入事件
                    this.eventEmitter.emit(EVENTS.SETTINGS_IMPORTED, importedSettings);
                } else {
                    this.showAlert('error', '设置文件格式无效');
                }
            } catch (error) {
                console.error('导入设置失败:', error);
                this.showAlert('error', '导入设置失败：文件格式错误');
            }
        });
        
        input.click();
    }

    /**
     * 导出设置
     */
    exportSettings() {
        try {
            const exportData = {
                settings: this.settings,
                metadata: {
                    exportedAt: new Date().toISOString(),
                    version: '1.0',
                    appName: 'AutoDatasetAnalyzer'
                }
            };
            
            const blob = new Blob([JSON.stringify(exportData, null, 2)], {
                type: 'application/json;charset=utf-8'
            });
            
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `settings_${TimeUtils.formatDate(new Date(), 'YYYY-MM-DD_HH-mm-ss')}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            this.showAlert('success', '设置导出成功');
            
            // 触发设置导出事件
            this.eventEmitter.emit(EVENTS.SETTINGS_EXPORTED, exportData);
        } catch (error) {
            console.error('导出设置失败:', error);
            this.showAlert('error', '导出设置失败');
        }
    }

    /**
     * 验证设置格式
     * @param {Object} settings - 设置对象
     * @returns {boolean}
     */
    validateSettings(settings) {
        if (!settings || typeof settings !== 'object') {
            return false;
        }
        
        // 检查必要的设置分类是否存在
        const requiredCategories = ['ui', 'upload', 'analysis', 'report'];
        for (const category of requiredCategories) {
            if (!settings[category] || typeof settings[category] !== 'object') {
                return false;
            }
        }
        
        return true;
    }

    /**
     * 清理数据
     */
    cleanupData() {
        if (confirm('确定要清理所有本地数据吗？这将删除所有上传的文件、分析结果和报告。此操作不可撤销。')) {
            try {
                // 清理各种本地存储数据
                const keysToRemove = [
                    STORAGE_KEYS.UPLOADED_FILES,
                    STORAGE_KEYS.ANALYSIS_RESULTS,
                    STORAGE_KEYS.REPORTS
                ];
                
                keysToRemove.forEach(key => {
                    StorageUtils.removeItem(key);
                });
                
                // 触发数据清理事件
                this.eventEmitter.emit(EVENTS.DATA_CLEANED);
                
                this.showAlert('success', '数据清理完成');
                
                // 刷新页面以重置应用状态
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
            } catch (error) {
                console.error('数据清理失败:', error);
                this.showAlert('error', '数据清理失败');
            }
        }
    }

    /**
     * 获取存储使用情况
     * @returns {Object}
     */
    getStorageUsage() {
        try {
            let totalSize = 0;
            const usage = {};
            
            // 计算各类数据的存储大小
            const storageKeys = [
                { key: STORAGE_KEYS.UPLOADED_FILES, name: '上传文件' },
                { key: STORAGE_KEYS.ANALYSIS_RESULTS, name: '分析结果' },
                { key: STORAGE_KEYS.REPORTS, name: '报告数据' },
                { key: STORAGE_KEYS.SETTINGS, name: '设置数据' }
            ];
            
            storageKeys.forEach(({ key, name }) => {
                const data = StorageUtils.getItem(key);
                const size = data ? JSON.stringify(data).length : 0;
                usage[key] = { name, size, sizeFormatted: this.formatBytes(size) };
                totalSize += size;
            });
            
            return {
                total: totalSize,
                totalFormatted: this.formatBytes(totalSize),
                breakdown: usage,
                maxSize: this.getSetting('storage.maxStorageSize') * 1024 * 1024, // MB to bytes
                usagePercent: Math.round((totalSize / (this.getSetting('storage.maxStorageSize') * 1024 * 1024)) * 100)
            };
        } catch (error) {
            console.error('获取存储使用情况失败:', error);
            return {
                total: 0,
                totalFormatted: '0 B',
                breakdown: {},
                maxSize: 0,
                usagePercent: 0
            };
        }
    }

    /**
     * 格式化字节数
     * @param {number} bytes - 字节数
     * @returns {string}
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 更新UI
     */
    updateUI() {
        this.updateSettingsForm();
        this.updateStorageInfo();
    }

    /**
     * 更新设置表单
     */
    updateSettingsForm() {
        const form = DOMUtils.$('#settings-form');
        if (!form) return;

        const inputs = form.querySelectorAll('.setting-input');
        
        inputs.forEach(input => {
            const path = input.dataset.settingPath;
            if (!path) return;

            const value = this.getSetting(path);
            
            if (input.type === 'checkbox') {
                input.checked = Boolean(value);
            } else {
                input.value = value;
            }
        });
    }

    /**
     * 更新存储信息
     */
    updateStorageInfo() {
        const container = DOMUtils.$('#storage-info');
        if (!container) return;

        const usage = this.getStorageUsage();
        
        const breakdownHtml = Object.entries(usage.breakdown)
            .map(([key, info]) => `
                <div class="storage-item">
                    <span class="storage-label">${info.name}:</span>
                    <span class="storage-value">${info.sizeFormatted}</span>
                </div>
            `).join('');

        container.innerHTML = `
            <div class="storage-summary">
                <h4>存储使用情况</h4>
                <div class="storage-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${Math.min(usage.usagePercent, 100)}%"></div>
                    </div>
                    <span class="progress-text">${usage.totalFormatted} / ${this.formatBytes(usage.maxSize)} (${usage.usagePercent}%)</span>
                </div>
            </div>
            
            <div class="storage-breakdown">
                <h5>详细分布</h5>
                ${breakdownHtml}
            </div>
        `;
    }

    /**
     * 显示提示信息
     * @param {string} type - 提示类型
     * @param {string} message - 提示消息
     */
    showAlert(type, message) {
        // 创建提示元素
        const alert = DOMUtils.createElement('div', {
            className: `alert alert-${type} alert-dismissible`,
            innerHTML: `
                <span class="alert-message">${message}</span>
                <button class="alert-close">&times;</button>
            `
        });

        // 添加到页面
        const container = DOMUtils.$('#alerts-container') || document.body;
        container.appendChild(alert);

        // 绑定关闭事件
        const closeBtn = alert.querySelector('.alert-close');
        DOMUtils.on(closeBtn, 'click', () => {
            container.removeChild(alert);
        });

        // 自动关闭
        if (this.getSetting('notifications.autoHide')) {
            setTimeout(() => {
                if (alert.parentNode) {
                    container.removeChild(alert);
                }
            }, this.getSetting('notifications.hideDelay'));
        }
    }

    /**
     * 保存设置到本地存储
     */
    saveSettings() {
        try {
            StorageUtils.setItem(STORAGE_KEYS.SETTINGS, this.settings);
        } catch (error) {
            console.error('保存设置失败:', error);
            this.showAlert('error', '保存设置失败');
        }
    }

    /**
     * 从本地存储加载设置
     */
    loadSettings() {
        try {
            const storedSettings = StorageUtils.getItem(STORAGE_KEYS.SETTINGS);
            if (storedSettings) {
                // 合并默认设置和存储的设置
                this.settings = DataUtils.mergeDeep(this.defaultSettings, storedSettings);
            } else {
                // 使用默认设置
                this.settings = DataUtils.deepClone(this.defaultSettings);
            }
        } catch (error) {
            console.error('加载设置失败:', error);
            this.settings = DataUtils.deepClone(this.defaultSettings);
        }
    }

    /**
     * 销毁组件
     */
    destroy() {
        // 清理事件监听器
        this.eventEmitter.removeAllListeners();
        
        // 清理主题媒体查询监听器
        if (this.themeMediaQuery) {
            this.themeMediaQuery.removeEventListener('change', this.themeChangeHandler);
        }
        
        // 重置状态
        this.settings = {};
    }
}

// 导出组件
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SettingsComponent;
} else {
    window.SettingsComponent = SettingsComponent;
}