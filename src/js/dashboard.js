class DashboardComponent {
    constructor() {
        this.stats = {
            totalDatasets: 0,
            analysisCount: 0,
            successRate: 0,
            avgProcessTime: 0
        };
        this.activities = [];
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadInitialData();
        this.startPeriodicUpdate();
    }

    bindEvents() {
        // 监听文件上传成功事件
        document.addEventListener('FILE_UPLOAD_SUCCESS', (e) => {
            this.handleFileUpload(e.detail);
        });

        // 监听分析完成事件
        document.addEventListener('ANALYSIS_COMPLETE', (e) => {
            this.handleAnalysisComplete(e.detail);
        });

        // 快速操作按钮已在HTML中使用onclick属性绑定，无需重复绑定
    }

    loadInitialData() {
        // 从实际数据计算统计信息
        this.calculateStatsFromData();
        
        // 从localStorage加载活动记录
        const savedActivities = localStorage.getItem('dashboardActivities');
        if (savedActivities) {
            this.activities = JSON.parse(savedActivities);
        }

        this.updateDisplay();
    }

    calculateStatsFromData() {
        try {
            // 计算数据集总数（从上传的文件数据）
            const uploadedFiles = StorageUtils.getItem(STORAGE_KEYS.uploadedFiles, []);
            const filesArray = Array.isArray(uploadedFiles) ? uploadedFiles : [];
            this.stats.totalDatasets = filesArray.length;
            
            // 计算分析任务数和成功率（从分析报告数据）
            const analysisReports = StorageUtils.getItem(STORAGE_KEYS.reports, []);
            const reportsArray = Array.isArray(analysisReports) ? analysisReports : [];
            this.stats.analysisCount = reportsArray.length;
            
            if (reportsArray.length > 0) {
                const successfulAnalyses = reportsArray.filter(report => 
                    report.status === 'completed' || report.success !== false
                );
                this.stats.successRate = Math.round((successfulAnalyses.length / reportsArray.length) * 100);
                
                // 计算平均处理时间
                const validProcessTimes = reportsArray
                    .filter(report => report.processTime && report.processTime > 0)
                    .map(report => report.processTime);
                    
                if (validProcessTimes.length > 0) {
                    const totalTime = validProcessTimes.reduce((sum, time) => sum + time, 0);
                    this.stats.avgProcessTime = Math.round(totalTime / validProcessTimes.length);
                }
            }
            
            // 数据概览已删除
            
        } catch (error) {
            console.error('计算统计数据失败:', error);
        }
    }
    
    // updateDataOverview方法已删除，因为数据概览功能已移除

    handleFileUpload(fileData) {
        // fileData包含files数组，获取文件名
        let fileName = '未知文件';
        if (fileData && fileData.files && fileData.files.length > 0) {
            if (fileData.files.length === 1) {
                fileName = fileData.files[0].name;
            } else {
                fileName = `${fileData.files.length}个文件`;
            }
        }
        
        this.addActivity('upload', `上传文件: ${fileName}`, new Date());
        // 重新计算统计数据
        this.calculateStatsFromData();
        this.saveData();
        this.updateDisplay();
    }

    handleAnalysisComplete(analysisData) {
        this.addActivity('analysis', 
            analysisData.success ? '分析完成' : '分析失败', 
            new Date()
        );
        
        // 重新计算统计数据
        this.calculateStatsFromData();
        this.saveData();
        this.updateDisplay();
    }

    addActivity(type, title, time) {
        this.activities.unshift({
            type,
            title,
            time: time.toISOString()
        });
        
        // 只保留最近10条活动
        if (this.activities.length > 10) {
            this.activities = this.activities.slice(0, 10);
        }
    }

    updateDisplay() {
        this.updateStats();
        this.updateActivities();
    }

    updateStats() {
        // 更新统计数据显示
        const elements = {
            'total-datasets': this.stats.totalDatasets,
            'analysis-count': this.stats.analysisCount,
            'success-rate': `${this.stats.successRate}%`,
            'avg-process-time': `${this.stats.avgProcessTime}s`
        };

        Object.entries(elements).forEach(([stat, value]) => {
            const element = document.querySelector(`[data-stat="${stat}"]`);
            if (element) {
                element.textContent = value;
            }
        });

        // 更新存储使用情况
        this.updateStorageDisplay();
    }

    updateActivities() {
        const activityList = document.querySelector('.activity-list');
        if (!activityList) return;

        if (this.activities.length === 0) {
            activityList.innerHTML = '<li class="activity-item"><div class="activity-content"><div class="activity-title">暂无活动记录</div></div></li>';
            return;
        }

        // 只显示最近1-2项活动
        const recentActivities = this.activities.slice(0, 2);
        
        activityList.innerHTML = recentActivities.map(activity => {
            const time = new Date(activity.time);
            const timeStr = this.formatTime(time);
            const iconSvg = this.getActivityIcon(activity.type);
            
            return `
                <li class="activity-item">
                    <div class="activity-icon">
                        ${iconSvg}
                    </div>
                    <div class="activity-content">
                        <div class="activity-title">${activity.title}</div>
                        <div class="activity-time">${timeStr}</div>
                    </div>
                </li>
            `;
        }).join('');
    }

    updateStorageDisplay() {
        try {
            const storageUsage = StorageUtils.getStorageUsage();
            const usageElement = document.querySelector('[data-stat="storage-usage"]');
            const sizeElement = document.getElementById('storage-size');
            const storageCard = document.querySelector('.storage-card');

            if (usageElement) {
                usageElement.textContent = `${storageUsage.usagePercent.toFixed(1)}%`;
            }

            if (sizeElement) {
                const usedSize = StorageUtils.formatBytes(storageUsage.totalSize);
                const totalSize = StorageUtils.formatBytes(storageUsage.estimatedLimit);
                sizeElement.textContent = `${usedSize} / ${totalSize}`;
            }

            // 根据使用率设置颜色
            if (storageCard) {
                storageCard.removeAttribute('data-usage');
                if (storageUsage.usagePercent >= 90) {
                    storageCard.setAttribute('data-usage', 'high');
                } else if (storageUsage.usagePercent >= 70) {
                    storageCard.setAttribute('data-usage', 'medium');
                } else {
                    storageCard.setAttribute('data-usage', 'low');
                }
            }
        } catch (error) {
            console.error('更新存储显示失败:', error);
        }
    }

    getActivityIcon(type) {
        const icons = {
            upload: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" /></svg>',
            analysis: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M22,21H2V3H4V19H6V17H10V19H12V16H16V19H18V17H22V21Z" /></svg>'
        };
        return icons[type] || icons.upload;
    }

    formatTime(date) {
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return '刚刚';
        if (minutes < 60) return `${minutes}分钟前`;
        if (hours < 24) return `${hours}小时前`;
        if (days < 7) return `${days}天前`;
        
        return date.toLocaleDateString('zh-CN');
    }

    saveData() {
        localStorage.setItem('dashboardStats', JSON.stringify(this.stats));
        localStorage.setItem('dashboardActivities', JSON.stringify(this.activities));
    }

    startPeriodicUpdate() {
        // 每30秒更新一次显示
        setInterval(() => {
            this.updateActivities();
        }, 30000);
    }

    refresh() {
        this.updateDisplay();
    }

    // 重置统计数据
    resetStats() {
        this.stats = {
            totalDatasets: 0,
            analysisCount: 0,
            successRate: 0,
            avgProcessTime: 0
        };
        this.activities = [];
        this.saveData();
        this.updateDisplay();
    }
}

// 导出组件
window.DashboardComponent = DashboardComponent;