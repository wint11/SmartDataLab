/**
 * 主应用程序
 * @fileoverview 应用程序入口，负责初始化和协调所有组件
 */

class App {
    constructor() {
        this.components = {};
        this.isInitialized = false;
        this.eventEmitter = new EventEmitter();
        this.init();
    }

    /**
     * 初始化应用程序
     */
    async init() {
        try {
            // 显示加载状态
            this.showLoadingState();
            
            // 检查浏览器兼容性
            if (!this.checkBrowserCompatibility()) {
                this.showBrowserCompatibilityError();
                return;
            }
            
            // 初始化组件
            await this.initializeComponents();
            
            // 绑定全局事件
            this.bindGlobalEvents();
            
            // 设置错误处理
            this.setupErrorHandling();
            
            // 应用初始设置
            this.applyInitialSettings();
            
            // 恢复应用状态
            this.restoreAppState();
            
            // 隐藏加载状态
            this.hideLoadingState();
            
            this.isInitialized = true;
            
            // 触发应用初始化完成事件
            this.eventEmitter.emit(EVENTS.APP_INITIALIZED);
            
            // 应用程序初始化完成
        } catch (error) {
            console.error('应用程序初始化失败:', error);
            this.showInitializationError(error);
        }
    }

    /**
     * 检查浏览器兼容性
     * @returns {boolean}
     */
    checkBrowserCompatibility() {
        const requiredFeatures = [
            'Promise',
            'fetch',
            'localStorage',
            'FileReader',
            'Worker'
        ];
        
        for (const feature of requiredFeatures) {
            if (!window[feature]) {
                console.error(`浏览器不支持 ${feature}`);
                return false;
            }
        }
        
        // 检查 ES6 支持
        try {
            new Function('(a = 0) => a');
        } catch (e) {
            console.error('浏览器不支持 ES6 语法');
            return false;
        }
        
        return true;
    }

    /**
     * 初始化所有组件
     */
    async initializeComponents() {
        try {
            // 按顺序初始化组件
            // 初始化设置组件
            this.components.settings = new SettingsComponent();
            
            // 初始化导航组件
            this.components.navigation = new Navigation();
            
            // 初始化上传组件
            this.components.upload = new UploadComponent();
            // 将上传组件实例暴露到全局作用域，供其他组件使用
            window.uploadComponent = this.components.upload;
            
            // 初始化分析组件
            this.components.analysis = new AnalysisComponent();
            // 将分析组件实例暴露到全局作用域，供其他组件使用
            window.analysisComponent = this.components.analysis;
            
            // 初始化报告组件
            this.components.report = new ReportComponent();
            
            // 初始化仪表板组件
            this.components.dashboard = new DashboardComponent();
            // 将仪表板组件实例暴露到全局作用域，供其他组件使用
            window.dashboardComponent = this.components.dashboard;
            
            // 设置组件间的通信
            this.setupComponentCommunication();
            
            // 所有组件初始化完成
        } catch (error) {
            console.error('组件初始化失败:', error);
            throw error;
        }
    }

    /**
     * 设置组件间通信
     */
    setupComponentCommunication() {
        // 上传完成后通知仪表板和自动切换到分析页面
        this.components.upload.eventEmitter.on(EVENTS.FILE_UPLOAD_COMPLETE, (data) => {
            // 通知仪表板更新统计
            this.components.dashboard.handleFileUpload(data);
            
            if (this.components.settings.getSetting('analysis.autoStart')) {
                this.components.navigation.navigateTo('analysis');
            }
        });
        
        // 分析完成后通知仪表板、报告组件并自动切换到报告页面
        this.components.analysis.eventEmitter.on(EVENTS.ANALYSIS_COMPLETE, (data) => {
            // 通知仪表板更新统计
            this.components.dashboard.handleAnalysisComplete(data);
            
            // 自动将分析结果添加到报告组件
            if (this.components.report && this.components.report.addAnalysisResult) {
                this.components.report.addAnalysisResult(data);
            }
            
            if (this.components.settings.getSetting('report.autoExport')) {
                this.components.navigation.navigateTo('report');
            }
        });
        
        // 设置变化时通知相关组件
        this.components.settings.eventEmitter.on(EVENTS.SETTING_CHANGED, (data) => {
            this.handleSettingChange(data.path, data.value);
        });
        
        // 数据清理时重置所有组件
        this.components.settings.eventEmitter.on(EVENTS.DATA_CLEANED, () => {
            this.resetAllComponents();
        });
        
        // 语言变化时更新界面
        this.components.settings.eventEmitter.on(EVENTS.LANGUAGE_CHANGED, (language) => {
            this.updateLanguage(language);
        });
    }

    /**
     * 处理设置变化
     * @param {string} path - 设置路径
     * @param {*} value - 设置值
     */
    handleSettingChange(path, value) {
        switch (path) {
            case 'upload.maxFileSize':
            case 'upload.maxFiles':
            case 'upload.allowedExtensions':
                // 更新上传组件配置
                this.components.upload.updateConfig();
                break;
                
            case 'analysis.maxRecordsPerBatch':
            case 'analysis.parallelProcessing':
                // 更新分析组件配置
                this.components.analysis.updateConfig();
                break;
                
            case 'report.defaultTemplate':
            case 'report.includeCharts':
                // 更新报告组件配置
                this.components.report.updateConfig();
                break;
                
            case 'performance.enableWorkers':
            case 'performance.maxWorkers':
                // 更新性能配置
                this.updatePerformanceConfig();
                break;
        }
    }

    /**
     * 更新性能配置
     */
    updatePerformanceConfig() {
        const enableWorkers = this.components.settings.getSetting('performance.enableWorkers');
        const maxWorkers = this.components.settings.getSetting('performance.maxWorkers');
        
        // 通知所有组件更新性能配置
        Object.values(this.components).forEach(component => {
            if (typeof component.updatePerformanceConfig === 'function') {
                component.updatePerformanceConfig({ enableWorkers, maxWorkers });
            }
        });
    }

    /**
     * 重置所有组件
     */
    resetAllComponents() {
        Object.values(this.components).forEach(component => {
            if (typeof component.reset === 'function') {
                component.reset();
            }
        });
        
        // 导航到首页
        this.components.navigation.navigateTo('dashboard');
    }

    /**
     * 更新语言
     * @param {string} language - 语言代码
     */
    updateLanguage(language) {
        // 这里可以添加国际化逻辑
        // 语言已切换
        
        // 通知所有组件更新语言
        Object.values(this.components).forEach(component => {
            if (typeof component.updateLanguage === 'function') {
                component.updateLanguage(language);
            }
        });
    }

    /**
     * 绑定全局事件
     */
    bindGlobalEvents() {
        // 窗口大小变化
        DOMUtils.on(window, 'resize', this.debounce(() => {
            this.handleWindowResize();
        }, 250));
        
        // 页面可见性变化
        DOMUtils.on(document, 'visibilitychange', () => {
            this.handleVisibilityChange();
        });
        
        // 在线状态变化
        DOMUtils.on(window, 'online', () => {
            this.handleOnlineStatusChange(true);
        });
        
        DOMUtils.on(window, 'offline', () => {
            this.handleOnlineStatusChange(false);
        });
        
        // 键盘快捷键
        DOMUtils.on(document, 'keydown', (e) => {
            this.handleKeyboardShortcuts(e);
        });
        
        // 页面卸载前保存状态
        DOMUtils.on(window, 'beforeunload', (e) => {
            this.saveAppState();
            
            // 如果有未保存的数据，提示用户
            if (this.hasUnsavedData()) {
                e.preventDefault();
                e.returnValue = '您有未保存的数据，确定要离开吗？';
                return e.returnValue;
            }
        });
    }

    /**
     * 处理窗口大小变化
     */
    handleWindowResize() {
        // 通知所有组件窗口大小已变化
        Object.values(this.components).forEach(component => {
            if (typeof component.handleResize === 'function') {
                component.handleResize();
            }
        });
        
        // 触发窗口大小变化事件
        this.eventEmitter.emit(EVENTS.WINDOW_RESIZED, {
            width: window.innerWidth,
            height: window.innerHeight
        });
    }

    /**
     * 处理页面可见性变化
     */
    handleVisibilityChange() {
        const isVisible = !document.hidden;
        
        if (isVisible) {
            // 页面变为可见时恢复操作
            this.resumeOperations();
        } else {
            // 页面隐藏时暂停操作
            this.pauseOperations();
        }
        
        // 触发可见性变化事件
        this.eventEmitter.emit(EVENTS.VISIBILITY_CHANGED, isVisible);
    }

    /**
     * 处理在线状态变化
     * @param {boolean} isOnline - 是否在线
     */
    handleOnlineStatusChange(isOnline) {
        const statusElement = DOMUtils.$('#connection-status');
        if (statusElement) {
            statusElement.textContent = isOnline ? '在线' : '离线';
            statusElement.className = `connection-status ${isOnline ? 'online' : 'offline'}`;
        }
        
        // 触发在线状态变化事件
        this.eventEmitter.emit(EVENTS.ONLINE_STATUS_CHANGED, isOnline);
    }

    /**
     * 处理键盘快捷键
     * @param {KeyboardEvent} e - 键盘事件
     */
    handleKeyboardShortcuts(e) {
        // Ctrl/Cmd + S: 保存
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            this.saveAppState();
            this.showAlert('success', '应用状态已保存');
        }
        
        // Ctrl/Cmd + Z: 撤销
        if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
            e.preventDefault();
            this.undo();
        }
        
        // Ctrl/Cmd + Shift + Z: 重做
        if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.shiftKey) {
            e.preventDefault();
            this.redo();
        }
        
        // F1: 帮助
        if (e.key === 'F1') {
            e.preventDefault();
            this.showHelp();
        }
        
        // Escape: 关闭模态框
        if (e.key === 'Escape') {
            this.closeModals();
        }
        
        // 数字键 1-5: 快速导航
        if (e.altKey && /^[1-5]$/.test(e.key)) {
            e.preventDefault();
            const pages = ['dashboard', 'upload', 'analysis', 'report', 'settings'];
            const pageIndex = parseInt(e.key) - 1;
            if (pages[pageIndex]) {
                this.components.navigation.navigateTo(pages[pageIndex]);
            }
        }
    }

    /**
     * 设置错误处理
     */
    setupErrorHandling() {
        // 全局错误处理
        window.addEventListener('error', (e) => {
            console.error('全局错误:', e.error);
            this.handleGlobalError(e.error);
        });
        
        // Promise 错误处理
        window.addEventListener('unhandledrejection', (e) => {
            console.error('未处理的 Promise 错误:', e.reason);
            this.handleGlobalError(e.reason);
        });
    }

    /**
     * 处理全局错误
     * @param {Error} error - 错误对象
     */
    handleGlobalError(error) {
        // 记录错误
        this.logError(error);
        
        // 显示用户友好的错误消息
        this.showAlert('error', '应用程序遇到错误，请刷新页面重试');
        
        // 触发错误事件
        this.eventEmitter.emit(EVENTS.GLOBAL_ERROR, error);
    }

    /**
     * 记录错误
     * @param {Error} error - 错误对象
     */
    logError(error) {
        const errorLog = {
            timestamp: new Date().toISOString(),
            message: error.message,
            stack: error.stack,
            userAgent: navigator.userAgent,
            url: window.location.href
        };
        
        // 保存到本地存储（用于调试）
        try {
            const existingLogs = StorageUtils.getItem('error_logs') || [];
            existingLogs.push(errorLog);
            
            // 只保留最近的 50 条错误日志
            if (existingLogs.length > 50) {
                existingLogs.splice(0, existingLogs.length - 50);
            }
            
            StorageUtils.setItem('error_logs', existingLogs);
        } catch (e) {
            console.error('保存错误日志失败:', e);
        }
    }

    /**
     * 应用初始设置
     */
    applyInitialSettings() {
        // 应用主题
        const theme = this.components.settings.getSetting('ui.theme');
        this.components.settings.changeTheme(theme);
        
        // 应用语言
        const language = this.components.settings.getSetting('ui.language');
        this.updateLanguage(language);
        
        // 应用其他UI设置
        this.components.settings.applySettings();
    }

    /**
     * 恢复应用状态
     */
    restoreAppState() {
        try {
            const appState = StorageUtils.getItem(STORAGE_KEYS.APP_STATE);
            if (appState) {
                // 恢复当前页面
                if (appState.currentPage) {
                    this.components.navigation.navigateTo(appState.currentPage);
                }
                
                // 恢复其他状态
                if (appState.lastActiveTime) {
                    const timeDiff = Date.now() - appState.lastActiveTime;
                    // 如果超过1小时，重置到首页
                    if (timeDiff > 60 * 60 * 1000) {
                        this.components.navigation.navigateTo('dashboard');
                    }
                }
            }
        } catch (error) {
            console.error('恢复应用状态失败:', error);
        }
    }

    /**
     * 保存应用状态
     */
    saveAppState() {
        try {
            const appState = {
                currentPage: this.components.navigation.getCurrentSection(),
                lastActiveTime: Date.now(),
                version: '1.0'
            };
            
            StorageUtils.setItem(STORAGE_KEYS.APP_STATE, appState);
        } catch (error) {
            console.error('保存应用状态失败:', error);
        }
    }

    /**
     * 检查是否有未保存的数据
     * @returns {boolean}
     */
    hasUnsavedData() {
        // 检查各个组件是否有未保存的数据
        return Object.values(this.components).some(component => {
            return typeof component.hasUnsavedData === 'function' && component.hasUnsavedData();
        });
    }

    /**
     * 暂停操作
     */
    pauseOperations() {
        Object.values(this.components).forEach(component => {
            if (typeof component.pause === 'function') {
                component.pause();
            }
        });
    }

    /**
     * 恢复操作
     */
    resumeOperations() {
        Object.values(this.components).forEach(component => {
            if (typeof component.resume === 'function') {
                component.resume();
            }
        });
    }

    /**
     * 撤销操作
     */
    undo() {
        // 这里可以实现全局撤销逻辑
        // 撤销操作
    }

    /**
     * 重做操作
     */
    redo() {
        // 这里可以实现全局重做逻辑
        // 重做操作
    }

    /**
     * 显示帮助
     */
    showHelp() {
        // 显示帮助模态框
        const helpModal = DOMUtils.createElement('div', {
            className: 'modal modal-help',
            innerHTML: `
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>帮助</h3>
                        <button class="modal-close">&times;</button>
                    </div>
                    <div class="modal-body">
                        <h4>键盘快捷键</h4>
                        <ul>
                            <li><kbd>Ctrl/Cmd + S</kbd> - 保存应用状态</li>
                            <li><kbd>Ctrl/Cmd + Z</kbd> - 撤销</li>
                            <li><kbd>Ctrl/Cmd + Shift + Z</kbd> - 重做</li>
                            <li><kbd>Alt + 1-5</kbd> - 快速导航</li>
                            <li><kbd>F1</kbd> - 显示帮助</li>
                            <li><kbd>Esc</kbd> - 关闭模态框</li>
                        </ul>
                        
                        <h4>使用说明</h4>
                        <ol>
                            <li>在"文件上传"页面上传txt格式的数据文件</li>
                            <li>系统会自动验证文件格式</li>
                            <li>在"数据分析"页面进行数据分析</li>
                            <li>在"分析报告"页面查看和导出报告</li>
                            <li>在"设置"页面配置应用程序</li>
                        </ol>
                    </div>
                </div>
            `
        });
        
        document.body.appendChild(helpModal);
        
        // 绑定关闭事件
        const closeBtn = helpModal.querySelector('.modal-close');
        DOMUtils.on(closeBtn, 'click', () => {
            document.body.removeChild(helpModal);
        });
        
        DOMUtils.on(helpModal, 'click', (e) => {
            if (e.target === helpModal) {
                document.body.removeChild(helpModal);
            }
        });
    }

    /**
     * 关闭所有模态框
     */
    closeModals() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (modal.parentNode) {
                modal.parentNode.removeChild(modal);
            }
        });
    }

    /**
     * 显示加载状态
     */
    showLoadingState() {
        const loadingElement = DOMUtils.$('#app-loading');
        if (loadingElement) {
            loadingElement.style.display = 'flex';
        }
    }

    /**
     * 隐藏加载状态
     */
    hideLoadingState() {
        const loadingElement = DOMUtils.$('#app-loading');
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
    }

    /**
     * 显示浏览器兼容性错误
     */
    showBrowserCompatibilityError() {
        const errorHtml = `
            <div class="browser-error">
                <h2>浏览器不兼容</h2>
                <p>您的浏览器不支持此应用程序所需的功能。</p>
                <p>请使用以下浏览器的最新版本：</p>
                <ul>
                    <li>Chrome 60+</li>
                    <li>Firefox 55+</li>
                    <li>Safari 11+</li>
                    <li>Edge 79+</li>
                </ul>
            </div>
        `;
        
        document.body.innerHTML = errorHtml;
    }

    /**
     * 显示初始化错误
     * @param {Error} error - 错误对象
     */
    showInitializationError(error) {
        const errorHtml = `
            <div class="init-error">
                <h2>应用程序初始化失败</h2>
                <p>应用程序无法正常启动，请刷新页面重试。</p>
                <p>如果问题持续存在，请联系技术支持。</p>
                <details>
                    <summary>错误详情</summary>
                    <pre>${error.message}\n${error.stack}</pre>
                </details>
                <button onclick="window.location.reload()">刷新页面</button>
            </div>
        `;
        
        document.body.innerHTML = errorHtml;
    }

    /**
     * 显示提示信息
     * @param {string} type - 提示类型
     * @param {string} message - 提示消息
     */
    showAlert(type, message) {
        if (this.components.settings) {
            this.components.settings.showAlert(type, message);
        } else {
            // 如果设置组件未初始化，使用简单的alert
            alert(message);
        }
    }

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
    }

    /**
     * 获取应用程序信息
     * @returns {Object}
     */
    getAppInfo() {
        return {
            name: '自动化数据集测试分析工具',
            version: '1.0.0',
            initialized: this.isInitialized,
            components: Object.keys(this.components),
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * 销毁应用程序
     */
    destroy() {
        // 保存应用状态
        this.saveAppState();
        
        // 销毁所有组件
        Object.values(this.components).forEach(component => {
            if (typeof component.destroy === 'function') {
                component.destroy();
            }
        });
        
        // 清理事件监听器
        this.eventEmitter.removeAllListeners();
        
        // 重置状态
        this.components = {};
        this.isInitialized = false;
        
        // 应用程序已销毁
    }
}

// 应用程序实例
let app;

// DOM 加载完成后初始化应用程序
DOMUtils.ready(() => {
    app = new App();
});

// 导出应用程序类和实例
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { App, app };
} else {
    window.App = App;
    window.app = app;
}