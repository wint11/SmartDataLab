/**
 * 导航组件
 * @fileoverview 处理页面导航和路由功能
 */

class Navigation {
    constructor() {
        this.currentSection = 'dashboard';
        this.sections = ['dashboard', 'upload', 'analysis', 'reports', 'settings'];
        this.eventEmitter = new EventEmitter();
        this.init();
    }

    /**
     * 初始化导航
     */
    init() {
        this.bindEvents();
        this.loadFromHash();
        this.updateActiveStates();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 导航链接点击事件
        DOMUtils.$$('.nav-link').forEach(link => {
            DOMUtils.on(link, 'click', (e) => {
                e.preventDefault();
                const href = link.getAttribute('href');
                if (href && href.startsWith('#')) {
                    const sectionId = href.substring(1);
                    this.navigateTo(sectionId);
                }
            });
        });

        // 浏览器前进后退事件
        window.addEventListener('hashchange', () => {
            this.loadFromHash();
        });

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch (e.key) {
                    case '1':
                        e.preventDefault();
                        this.navigateTo('dashboard');
                        break;
                    case '2':
                        e.preventDefault();
                        this.navigateTo('upload');
                        break;
                    case '3':
                        e.preventDefault();
                        this.navigateTo('analysis');
                        break;
                    case '4':
                        e.preventDefault();
                        this.navigateTo('reports');
                        break;
                    case '5':
                        e.preventDefault();
                        this.navigateTo('settings');
                        break;
                }
            }
        });
    }

    /**
     * 从URL哈希加载页面
     */
    loadFromHash() {
        const hash = window.location.hash.substring(1);
        if (hash && this.sections.includes(hash)) {
            this.navigateTo(hash, false);
        } else {
            this.navigateTo('dashboard', false);
        }
    }

    /**
     * 导航到指定页面
     * @param {string} sectionId - 页面ID
     * @param {boolean} updateHash - 是否更新URL哈希
     */
    navigateTo(sectionId, updateHash = true) {
        if (!this.sections.includes(sectionId)) {
            console.warn(`未知的页面: ${sectionId}`);
            return;
        }

        // 检查是否可以离开当前页面
        if (!this.canLeaveCurrentSection()) {
            return;
        }

        const previousSection = this.currentSection;
        this.currentSection = sectionId;

        // 更新URL哈希
        if (updateHash) {
            window.location.hash = sectionId;
        }

        // 隐藏所有页面
        this.hideAllSections();

        // 显示目标页面
        this.showSection(sectionId);

        // 更新导航状态
        this.updateActiveStates();

        // 触发导航事件
        this.eventEmitter.emit(EVENTS.NAVIGATION_CHANGE, {
            from: previousSection,
            to: sectionId
        });

        // 页面特定的初始化
        this.initializeSection(sectionId);

        // 更新页面标题
        this.updatePageTitle(sectionId);

        // 滚动到顶部
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /**
     * 检查是否可以离开当前页面
     * @returns {boolean}
     */
    canLeaveCurrentSection() {
        switch (this.currentSection) {
            case 'upload':
                // 检查是否有正在上传的文件
                const uploadComponent = window.uploadComponent;
                if (uploadComponent && typeof uploadComponent.isUploading === 'function' && uploadComponent.isUploading()) {
                    return confirm('文件正在上传中，确定要离开吗？');
                }
                break;
            case 'analysis':
                // 检查是否有正在进行的分析
                const analysisComponent = window.analysisComponent;
                if (analysisComponent && typeof analysisComponent.isAnalyzing === 'function' && analysisComponent.isAnalyzing()) {
                    return confirm('分析正在进行中，确定要离开吗？');
                }
                break;
        }
        return true;
    }

    /**
     * 隐藏所有页面
     */
    hideAllSections() {
        DOMUtils.$$('.section').forEach(section => {
            DOMUtils.removeClass(section, 'active');
        });
    }

    /**
     * 显示指定页面
     * @param {string} sectionId - 页面ID
     */
    showSection(sectionId) {
        const section = DOMUtils.$(`#${sectionId}`);
        if (section) {
            DOMUtils.addClass(section, 'active');
        }
    }

    /**
     * 更新导航活动状态
     */
    updateActiveStates() {
        // 移除所有活动状态
        DOMUtils.$$('.nav-link').forEach(link => {
            DOMUtils.removeClass(link, 'active');
        });

        // 添加当前页面的活动状态
        const activeLink = DOMUtils.$(`a[href="#${this.currentSection}"]`);
        if (activeLink) {
            DOMUtils.addClass(activeLink, 'active');
        }
    }

    /**
     * 初始化页面特定功能
     * @param {string} sectionId - 页面ID
     */
    initializeSection(sectionId) {
        switch (sectionId) {
            case 'dashboard':
                // 刷新仪表板数据
                if (window.dashboardComponent) {
                    window.dashboardComponent.refresh();
                }
                break;
            case 'upload':
                // 初始化上传组件
                if (window.uploadComponent) {
                    window.uploadComponent.refresh();
                }
                break;
            case 'analysis':
                // 初始化分析组件
                if (window.analysisComponent) {
                    window.analysisComponent.refresh();
                }
                break;
            case 'reports':
                // 加载报告列表
                if (window.reportsComponent) {
                    window.reportsComponent.loadReports();
                }
                break;
            case 'settings':
                // 加载设置
                if (window.settingsComponent) {
                    window.settingsComponent.loadSettings();
                }
                break;
        }
    }

    /**
     * 更新页面标题
     * @param {string} sectionId - 页面ID
     */
    updatePageTitle(sectionId) {
        const titles = {
            dashboard: '仪表板',
            upload: '数据上传',
            analysis: '数据分析',
            reports: '报告',
            settings: '设置'
        };

        const title = titles[sectionId] || '未知页面';
        document.title = `${title} - ${APP_CONFIG.name}`;
    }

    /**
     * 获取当前页面
     * @returns {string}
     */
    getCurrentSection() {
        return this.currentSection;
    }

    /**
     * 监听导航事件
     * @param {Function} callback - 回调函数
     */
    onNavigationChange(callback) {
        this.eventEmitter.on(EVENTS.NAVIGATION_CHANGE, callback);
    }

    /**
     * 移除导航事件监听
     * @param {Function} callback - 回调函数
     */
    offNavigationChange(callback) {
        this.eventEmitter.off(EVENTS.NAVIGATION_CHANGE, callback);
    }

    /**
     * 添加面包屑导航
     * @param {Array} breadcrumbs - 面包屑数组
     */
    setBreadcrumbs(breadcrumbs) {
        const breadcrumbContainer = DOMUtils.$('.breadcrumb');
        if (!breadcrumbContainer) return;

        breadcrumbContainer.innerHTML = '';

        breadcrumbs.forEach((crumb, index) => {
            const item = DOMUtils.createElement('span', {
                className: 'breadcrumb-item'
            });

            if (crumb.link && index < breadcrumbs.length - 1) {
                const link = DOMUtils.createElement('a', {
                    href: crumb.link,
                    className: 'breadcrumb-link'
                }, crumb.text);
                
                DOMUtils.on(link, 'click', (e) => {
                    e.preventDefault();
                    if (crumb.link.startsWith('#')) {
                        this.navigateTo(crumb.link.substring(1));
                    }
                });
                
                item.appendChild(link);
            } else {
                item.textContent = crumb.text;
                if (index === breadcrumbs.length - 1) {
                    DOMUtils.addClass(item, 'active');
                }
            }

            breadcrumbContainer.appendChild(item);

            // 添加分隔符
            if (index < breadcrumbs.length - 1) {
                const separator = DOMUtils.createElement('span', {
                    className: 'breadcrumb-separator'
                }, ' / ');
                breadcrumbContainer.appendChild(separator);
            }
        });
    }

    /**
     * 显示加载状态
     * @param {boolean} show - 是否显示
     */
    showLoading(show = true) {
        const loadingOverlay = DOMUtils.$('#loading-overlay');
        if (loadingOverlay) {
            if (show) {
                DOMUtils.addClass(loadingOverlay, 'active');
            } else {
                DOMUtils.removeClass(loadingOverlay, 'active');
            }
        }
    }

    /**
     * 销毁导航组件
     */
    destroy() {
        // 移除事件监听器
        DOMUtils.$$('.nav-link').forEach(link => {
            link.replaceWith(link.cloneNode(true));
        });

        window.removeEventListener('hashchange', this.loadFromHash);
        document.removeEventListener('keydown', this.handleKeydown);

        // 清理事件发射器
        this.eventEmitter = null;
    }
}

// 导出导航组件
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Navigation;
} else {
    window.Navigation = Navigation;
}