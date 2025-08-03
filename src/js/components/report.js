/**
 * 报告生成组件
 * @fileoverview 处理分析报告的生成、展示和导出功能
 */

class ReportComponent {
    constructor() {
        this.reports = [];
        this.currentReport = null;
        this.isGenerating = false;
        this.eventEmitter = new EventEmitter();
        this.chartInstances = new Map();
        this.reportTemplates = {
            summary: {
                name: '摘要报告',
                description: '包含主要统计信息和关键指标',
                sections: ['overview', 'accuracy', 'errors']
            },
            detailed: {
                name: '详细报告',
                description: '包含所有分析结果和详细图表',
                sections: ['overview', 'accuracy', 'errors', 'time', 'category', 'model']
            },
            custom: {
                name: '自定义报告',
                description: '用户自定义选择报告内容',
                sections: []
            }
        };
        this.init();
    }

    /**
     * 初始化组件
     */
    init() {
        this.bindEvents();
        this.loadStoredReports();
        this.updateUI();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 生成报告按钮
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('generate-report-btn')) {
                this.showReportDialog();
            }
        });

        // 报告模板选择
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.classList.contains('report-template-radio')) {
                this.handleTemplateChange(e.target.value);
            }
        });

        // 报告章节选择
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.classList.contains('report-section-checkbox')) {
                this.handleSectionChange();
            }
        });

        // 查看报告
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('view-report-btn')) {
                const reportId = e.target.dataset.reportId;
                this.viewReport(reportId);
            }
        });

        // 导出报告
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('export-report-btn')) {
                const reportId = e.target.dataset.reportId;
                const format = e.target.dataset.format || 'html';
                this.exportReport(reportId, format);
            }
        });

        // 删除报告
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('delete-report-btn')) {
                const reportId = e.target.dataset.reportId;
                this.deleteReport(reportId);
            }
        });

        // 监听分析完成事件
        if (window.analysisComponent) {
            window.analysisComponent.eventEmitter.on(EVENTS.ANALYSIS_COMPLETE, (analysis) => {
                this.onAnalysisComplete(analysis);
            });
        }
    }

    /**
     * 显示报告生成对话框
     */
    showReportDialog() {
        // 检查是否有分析结果
        const analysisComponent = window.analysisComponent;
        if (!analysisComponent) {
            this.showAlert('error', '请先初始化分析组件');
            return;
        }

        const analysisResults = analysisComponent.getAnalysisResults();
        const completedAnalysis = analysisResults.filter(a => a.status === 'completed');
        
        if (completedAnalysis.length === 0) {
            this.showAlert('warning', '请先完成数据分析');
            return;
        }

        const modal = this.createReportDialog(completedAnalysis);
        document.body.appendChild(modal);
        DOMUtils.addClass(modal, 'active');
    }

    /**
     * 创建报告生成对话框
     * @param {Array} analysisResults - 分析结果列表
     * @returns {Element}
     */
    createReportDialog(analysisResults) {
        const modal = DOMUtils.createElement('div', {
            className: 'modal-overlay report-dialog',
            id: 'report-dialog'
        });

        const analysisOptionsHtml = analysisResults.map(analysis => `
            <option value="${analysis.id}">${analysis.name} (${TimeUtils.formatDate(new Date(analysis.startTime))})</option>
        `).join('');

        const templateOptionsHtml = Object.entries(this.reportTemplates).map(([key, template]) => `
            <div class="template-option">
                <label class="radio-label">
                    <input type="radio" name="reportTemplate" value="${key}" class="report-template-radio" ${key === 'summary' ? 'checked' : ''}>
                    <span class="radio-text">
                        <strong>${template.name}</strong>
                        <small>${template.description}</small>
                    </span>
                </label>
            </div>
        `).join('');

        const sectionOptionsHtml = this.generateSectionOptions('summary');

        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>生成报告</h3>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="report-form">
                        <div class="form-group">
                            <label for="analysis-select">选择分析结果:</label>
                            <select id="analysis-select" class="form-control" required>
                                <option value="">请选择分析结果</option>
                                ${analysisOptionsHtml}
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label for="report-name">报告名称:</label>
                            <input type="text" id="report-name" class="form-control" 
                                   placeholder="自动生成" value="报告_${TimeUtils.formatDate(new Date(), 'YYYY-MM-DD_HH-mm-ss')}">
                        </div>
                        
                        <div class="form-group">
                            <label>报告模板:</label>
                            <div class="template-options">
                                ${templateOptionsHtml}
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label>报告内容:</label>
                            <div class="section-options" id="section-options">
                                ${sectionOptionsHtml}
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label>
                                <input type="checkbox" id="include-charts" checked>
                                包含图表
                            </label>
                        </div>
                        
                        <div class="form-group">
                            <label>
                                <input type="checkbox" id="include-raw-data">
                                包含原始数据
                            </label>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary modal-close">取消</button>
                    <button class="btn btn-primary" id="confirm-generate-btn">生成报告</button>
                </div>
            </div>
        `;

        // 绑定事件
        const closeButtons = modal.querySelectorAll('.modal-close');
        closeButtons.forEach(btn => {
            DOMUtils.on(btn, 'click', () => {
                document.body.removeChild(modal);
            });
        });

        const confirmBtn = modal.querySelector('#confirm-generate-btn');
        DOMUtils.on(confirmBtn, 'click', () => {
            this.handleReportGeneration(modal);
        });

        // 点击背景关闭
        DOMUtils.on(modal, 'click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });

        return modal;
    }

    /**
     * 生成章节选项
     * @param {string} templateKey - 模板键
     * @returns {string}
     */
    generateSectionOptions(templateKey) {
        const template = this.reportTemplates[templateKey];
        const allSections = {
            overview: { name: '概览', description: '总体统计和摘要信息' },
            accuracy: { name: '准确率分析', description: '准确率统计和分布' },
            errors: { name: '错误分析', description: '错误模式和分布' },
            time: { name: '时间分析', description: '时间分布和趋势' },
            category: { name: '类别分析', description: '按类别的性能分析' },
            model: { name: '模型分析', description: '模型回复质量分析' }
        };

        return Object.entries(allSections).map(([key, section]) => {
            const checked = template.sections.includes(key) ? 'checked' : '';
            const disabled = templateKey !== 'custom' ? 'disabled' : '';
            
            return `
                <div class="section-option">
                    <label class="checkbox-label">
                        <input type="checkbox" value="${key}" class="report-section-checkbox" ${checked} ${disabled}>
                        <span class="checkbox-text">
                            <strong>${section.name}</strong>
                            <small>${section.description}</small>
                        </span>
                    </label>
                </div>
            `;
        }).join('');
    }

    /**
     * 处理模板变化
     * @param {string} templateKey - 模板键
     */
    handleTemplateChange(templateKey) {
        const sectionContainer = DOMUtils.$('#section-options');
        if (sectionContainer) {
            sectionContainer.innerHTML = this.generateSectionOptions(templateKey);
        }
    }

    /**
     * 处理章节变化
     */
    handleSectionChange() {
        // 如果是自定义模板，更新自定义模板的章节
        const customRadio = DOMUtils.$('input[name="reportTemplate"][value="custom"]');
        if (customRadio && customRadio.checked) {
            const checkedSections = Array.from(DOMUtils.$$('.report-section-checkbox:checked'))
                .map(cb => cb.value);
            this.reportTemplates.custom.sections = checkedSections;
        }
    }

    /**
     * 处理报告生成
     * @param {Element} modal - 模态框元素
     */
    async handleReportGeneration(modal) {
        const form = modal.querySelector('#report-form');
        const formData = new FormData(form);
        
        const analysisId = DOMUtils.$('#analysis-select').value;
        const reportName = DOMUtils.$('#report-name').value || `报告_${TimeUtils.formatDate(new Date(), 'YYYY-MM-DD_HH-mm-ss')}`;
        const templateKey = DOMUtils.$('input[name="reportTemplate"]:checked').value;
        const includeCharts = DOMUtils.$('#include-charts').checked;
        const includeRawData = DOMUtils.$('#include-raw-data').checked;
        
        const selectedSections = Array.from(DOMUtils.$$('.report-section-checkbox:checked'))
            .map(cb => cb.value);

        if (!analysisId) {
            this.showAlert('warning', '请选择分析结果');
            return;
        }

        if (selectedSections.length === 0) {
            this.showAlert('warning', '请至少选择一个报告章节');
            return;
        }

        // 关闭对话框
        document.body.removeChild(modal);

        // 开始生成报告
        await this.generateReport({
            analysisId,
            name: reportName,
            template: templateKey,
            sections: selectedSections,
            includeCharts,
            includeRawData
        });
    }

    /**
     * 生成报告
     * @param {Object} config - 报告配置
     */
    async generateReport(config) {
        this.isGenerating = true;
        this.showProgress(true);

        try {
            // 获取分析结果
            const analysisComponent = window.analysisComponent;
            const analysis = analysisComponent.getAnalysisResults().find(a => a.id === config.analysisId);
            
            if (!analysis) {
                throw new Error('找不到指定的分析结果');
            }

            this.updateProgress(10, '准备报告数据...');

            // 创建报告对象
            const report = {
                id: DataUtils.generateId('report'),
                name: config.name,
                analysisId: config.analysisId,
                analysisName: analysis.name,
                template: config.template,
                sections: config.sections,
                includeCharts: config.includeCharts,
                includeRawData: config.includeRawData,
                createdAt: new Date().toISOString(),
                status: 'generating',
                content: {}
            };

            this.currentReport = report;

            // 生成各个章节
            for (let i = 0; i < config.sections.length; i++) {
                const section = config.sections[i];
                const progress = 10 + (i / config.sections.length) * 80;
                this.updateProgress(progress, `生成${this.getSectionName(section)}...`);
                
                report.content[section] = await this.generateSection(section, analysis, config);
            }

            // 生成报告HTML
            this.updateProgress(90, '生成报告页面...');
            report.html = this.generateReportHTML(report, analysis);

            // 完成报告
            report.status = 'completed';
            report.generatedAt = new Date().toISOString();
            report.duration = new Date(report.generatedAt) - new Date(report.createdAt);

            this.reports.push(report);
            this.currentReport = null;

            this.updateProgress(100, '报告生成完成！');
            this.showAlert('success', '报告生成完成');

            // 触发报告生成完成事件
            this.eventEmitter.emit(EVENTS.REPORT_GENERATED, report);

        } catch (error) {
            console.error('报告生成失败:', error);
            this.showAlert('error', `报告生成失败: ${error.message}`);
            
            if (this.currentReport) {
                this.currentReport.status = 'failed';
                this.currentReport.error = error.message;
            }
        } finally {
            this.isGenerating = false;
            this.showProgress(false);
            this.updateUI();
            this.saveReportsToStorage();
        }
    }

    /**
     * 生成报告章节
     * @param {string} section - 章节名称
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    async generateSection(section, analysis, config) {
        switch (section) {
            case 'overview':
                return this.generateOverviewSection(analysis, config);
            case 'accuracy':
                return this.generateAccuracySection(analysis, config);
            case 'errors':
                return this.generateErrorSection(analysis, config);
            case 'time':
                return this.generateTimeSection(analysis, config);
            case 'category':
                return this.generateCategorySection(analysis, config);
            case 'model':
                return this.generateModelSection(analysis, config);
            default:
                throw new Error(`未知的报告章节: ${section}`);
        }
    }

    /**
     * 生成概览章节
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    generateOverviewSection(analysis, config) {
        const overview = {
            title: '数据概览',
            summary: {
                analysisName: analysis.name,
                analysisTime: TimeUtils.formatDate(new Date(analysis.startTime)),
                totalFiles: analysis.files.length,
                totalRecords: analysis.totalRecords,
                duration: `${(analysis.duration / 1000).toFixed(2)}秒`
            },
            files: analysis.files,
            keyMetrics: {}
        };

        // 提取关键指标
        if (analysis.results.accuracy) {
            overview.keyMetrics.accuracy = analysis.results.accuracy.overall.accuracy;
        }
        
        if (analysis.results.error) {
            overview.keyMetrics.errorRate = analysis.results.error.errorRate;
            overview.keyMetrics.totalErrors = analysis.results.error.totalErrors;
        }
        
        if (analysis.results.category) {
            overview.keyMetrics.totalCategories = analysis.results.category.totalCategories;
        }

        return overview;
    }

    /**
     * 生成准确率章节
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    generateAccuracySection(analysis, config) {
        const accuracyData = analysis.results.accuracy;
        if (!accuracyData) {
            return { title: '准确率分析', error: '无准确率分析数据' };
        }

        const section = {
            title: '准确率分析',
            overall: accuracyData.overall,
            byOption: accuracyData.byOption,
            confusionMatrix: accuracyData.confusionMatrix,
            charts: []
        };

        if (config.includeCharts) {
            // 准确率饼图数据
            section.charts.push({
                type: 'pie',
                title: '整体准确率',
                data: {
                    labels: ['正确', '错误'],
                    datasets: [{
                        data: [accuracyData.overall.correct, accuracyData.overall.total - accuracyData.overall.correct],
                        backgroundColor: ['#4CAF50', '#F44336']
                    }]
                }
            });

            // 各选项准确率柱状图
            const options = Object.keys(accuracyData.byOption).sort();
            section.charts.push({
                type: 'bar',
                title: '各选项准确率',
                data: {
                    labels: options.map(opt => `选项${opt}`),
                    datasets: [{
                        label: '准确率(%)',
                        data: options.map(opt => accuracyData.byOption[opt]),
                        backgroundColor: '#2196F3'
                    }]
                }
            });
        }

        return section;
    }

    /**
     * 生成错误章节
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    generateErrorSection(analysis, config) {
        const errorData = analysis.results.error;
        if (!errorData) {
            return { title: '错误分析', error: '无错误分析数据' };
        }

        const section = {
            title: '错误分析',
            summary: {
                totalErrors: errorData.totalErrors,
                errorRate: errorData.errorRate,
                mostCommonError: errorData.mostCommonError
            },
            errorPatterns: errorData.errorPatterns,
            errorsByOption: errorData.errorsByOption,
            charts: []
        };

        if (config.includeCharts) {
            // 错误模式图表
            const patterns = Object.entries(errorData.errorPatterns).slice(0, 10);
            if (patterns.length > 0) {
                section.charts.push({
                    type: 'bar',
                    title: '常见错误模式',
                    data: {
                        labels: patterns.map(([pattern]) => pattern),
                        datasets: [{
                            label: '错误次数',
                            data: patterns.map(([, data]) => data.count),
                            backgroundColor: '#FF9800'
                        }]
                    }
                });
            }

            // 各选项错误分布
            const errorOptions = Object.entries(errorData.errorsByOption);
            if (errorOptions.length > 0) {
                section.charts.push({
                    type: 'doughnut',
                    title: '各选项错误分布',
                    data: {
                        labels: errorOptions.map(([opt]) => `选项${opt}`),
                        datasets: [{
                            data: errorOptions.map(([, count]) => count),
                            backgroundColor: ['#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5']
                        }]
                    }
                });
            }
        }

        return section;
    }

    /**
     * 生成时间章节
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    generateTimeSection(analysis, config) {
        const timeData = analysis.results.time;
        if (!timeData || !timeData.timeRange) {
            return { title: '时间分析', error: '无时间分析数据' };
        }

        const section = {
            title: '时间分析',
            timeRange: timeData.timeRange,
            hourlyStats: timeData.hourlyStats,
            dailyStats: timeData.dailyStats,
            weeklyStats: timeData.weeklyStats,
            charts: []
        };

        if (config.includeCharts) {
            // 小时分布图
            const hours = Object.keys(timeData.hourlyStats).map(Number).sort((a, b) => a - b);
            section.charts.push({
                type: 'line',
                title: '24小时分布',
                data: {
                    labels: hours.map(h => `${h}:00`),
                    datasets: [{
                        label: '题目数量',
                        data: hours.map(h => timeData.hourlyStats[h].total),
                        borderColor: '#2196F3',
                        fill: false
                    }, {
                        label: '准确率(%)',
                        data: hours.map(h => timeData.hourlyStats[h].accuracy),
                        borderColor: '#4CAF50',
                        fill: false,
                        yAxisID: 'y1'
                    }]
                },
                options: {
                    scales: {
                        y1: {
                            type: 'linear',
                            display: true,
                            position: 'right'
                        }
                    }
                }
            });

            // 星期分布图
            const weekDays = Object.keys(timeData.weeklyStats);
            section.charts.push({
                type: 'bar',
                title: '星期分布',
                data: {
                    labels: weekDays,
                    datasets: [{
                        label: '题目数量',
                        data: weekDays.map(day => timeData.weeklyStats[day].total),
                        backgroundColor: '#9C27B0'
                    }]
                }
            });
        }

        return section;
    }

    /**
     * 生成类别章节
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    generateCategorySection(analysis, config) {
        const categoryData = analysis.results.category;
        if (!categoryData) {
            return { title: '类别分析', error: '无类别分析数据' };
        }

        const section = {
            title: '类别分析',
            summary: {
                totalCategories: categoryData.totalCategories,
                bestCategory: categoryData.bestCategory,
                worstCategory: categoryData.worstCategory
            },
            categoryStats: categoryData.categoryStats,
            charts: []
        };

        if (config.includeCharts) {
            // 类别准确率排行
            const categories = Object.entries(categoryData.categoryStats)
                .sort(([,a], [,b]) => b.accuracy - a.accuracy)
                .slice(0, 15);
            
            if (categories.length > 0) {
                section.charts.push({
                    type: 'horizontalBar',
                    title: '类别准确率排行',
                    data: {
                        labels: categories.map(([name]) => name),
                        datasets: [{
                            label: '准确率(%)',
                            data: categories.map(([, stats]) => stats.accuracy),
                            backgroundColor: '#00BCD4'
                        }]
                    }
                });
            }

            // 类别题目数量分布
            const topCategories = Object.entries(categoryData.categoryStats)
                .sort(([,a], [,b]) => b.total - a.total)
                .slice(0, 10);
            
            if (topCategories.length > 0) {
                section.charts.push({
                    type: 'pie',
                    title: '类别题目数量分布(前10)',
                    data: {
                        labels: topCategories.map(([name]) => name),
                        datasets: [{
                            data: topCategories.map(([, stats]) => stats.total),
                            backgroundColor: [
                                '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF',
                                '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384'
                            ]
                        }]
                    }
                });
            }
        }

        return section;
    }

    /**
     * 生成模型章节
     * @param {Object} analysis - 分析结果
     * @param {Object} config - 配置
     * @returns {Object}
     */
    generateModelSection(analysis, config) {
        const modelData = analysis.results.model;
        if (!modelData) {
            return { title: '模型分析', error: '无模型分析数据' };
        }

        const section = {
            title: '模型分析',
            summary: {
                totalResponses: modelData.totalResponses,
                averageLength: modelData.averageLength,
                lengthRange: modelData.lengthRange,
                confidenceIndicators: modelData.confidenceIndicators
            },
            lengthDistribution: modelData.lengthDistribution,
            answerPatterns: modelData.answerPatterns,
            qualityAccuracy: modelData.qualityAccuracy,
            charts: []
        };

        if (config.includeCharts) {
            // 回复长度分布
            const lengthEntries = Object.entries(modelData.lengthDistribution);
            section.charts.push({
                type: 'bar',
                title: '回复长度分布',
                data: {
                    labels: lengthEntries.map(([range]) => `${range}字符`),
                    datasets: [{
                        label: '回复数量',
                        data: lengthEntries.map(([, count]) => count),
                        backgroundColor: '#795548'
                    }]
                }
            });

            // 置信度分布
            const confidenceEntries = Object.entries(modelData.confidenceIndicators);
            section.charts.push({
                type: 'doughnut',
                title: '置信度分布',
                data: {
                    labels: confidenceEntries.map(([level]) => {
                        const labels = { high: '高', medium: '中', low: '低' };
                        return labels[level] || level;
                    }),
                    datasets: [{
                        data: confidenceEntries.map(([, count]) => count),
                        backgroundColor: ['#4CAF50', '#FF9800', '#F44336']
                    }]
                }
            });
        }

        return section;
    }

    /**
     * 生成报告HTML
     * @param {Object} report - 报告对象
     * @param {Object} analysis - 分析结果
     * @returns {string}
     */
    generateReportHTML(report, analysis) {
        const sectionsHtml = report.sections.map(sectionKey => {
            const section = report.content[sectionKey];
            if (!section) return '';
            
            return this.generateSectionHTML(sectionKey, section, report.includeCharts);
        }).join('');

        return `
            <!DOCTYPE html>
            <html lang="zh-CN">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>${report.name}</title>
                <style>
                    ${this.getReportCSS()}
                </style>
                ${report.includeCharts ? '<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>' : ''}
            </head>
            <body>
                <div class="report-container">
                    <header class="report-header">
                        <h1>${report.name}</h1>
                        <div class="report-meta">
                            <p>基于分析: ${analysis.name}</p>
                            <p>生成时间: ${TimeUtils.formatDate(new Date(report.createdAt))}</p>
                            <p>数据记录: ${analysis.totalRecords}条</p>
                        </div>
                    </header>
                    
                    <main class="report-content">
                        ${sectionsHtml}
                    </main>
                    
                    <footer class="report-footer">
                        <p>报告由自动化数据集测试分析工具生成</p>
                        <p>生成时间: ${TimeUtils.formatDate(new Date())}</p>
                    </footer>
                </div>
                
                ${report.includeCharts ? this.getChartScripts(report) : ''}
            </body>
            </html>
        `;
    }

    /**
     * 生成章节HTML
     * @param {string} sectionKey - 章节键
     * @param {Object} section - 章节数据
     * @param {boolean} includeCharts - 是否包含图表
     * @returns {string}
     */
    generateSectionHTML(sectionKey, section, includeCharts) {
        if (section.error) {
            return `
                <section class="report-section">
                    <h2>${section.title}</h2>
                    <div class="error-message">${section.error}</div>
                </section>
            `;
        }

        let html = `
            <section class="report-section" id="section-${sectionKey}">
                <h2>${section.title}</h2>
        `;

        // 根据章节类型生成内容
        switch (sectionKey) {
            case 'overview':
                html += this.generateOverviewHTML(section);
                break;
            case 'accuracy':
                html += this.generateAccuracyHTML(section, includeCharts);
                break;
            case 'errors':
                html += this.generateErrorHTML(section, includeCharts);
                break;
            case 'time':
                html += this.generateTimeHTML(section, includeCharts);
                break;
            case 'category':
                html += this.generateCategoryHTML(section, includeCharts);
                break;
            case 'model':
                html += this.generateModelHTML(section, includeCharts);
                break;
        }

        html += '</section>';
        return html;
    }

    /**
     * 生成概览HTML
     * @param {Object} section - 章节数据
     * @returns {string}
     */
    generateOverviewHTML(section) {
        const metricsHtml = Object.entries(section.keyMetrics)
            .map(([key, value]) => {
                const labels = {
                    accuracy: '准确率',
                    errorRate: '错误率',
                    totalErrors: '错误总数',
                    totalCategories: '类别总数'
                };
                const unit = key === 'accuracy' || key === 'errorRate' ? '%' : '';
                return `
                    <div class="metric-item">
                        <span class="metric-label">${labels[key] || key}:</span>
                        <span class="metric-value">${typeof value === 'number' ? value.toFixed(2) : value}${unit}</span>
                    </div>
                `;
            }).join('');

        const filesHtml = section.files.map(file => `
            <tr>
                <td>${file.name}</td>
                <td>${file.recordCount}</td>
            </tr>
        `).join('');

        return `
            <div class="overview-content">
                <div class="summary-info">
                    <h3>分析摘要</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <span class="info-label">分析名称:</span>
                            <span class="info-value">${section.summary.analysisName}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">分析时间:</span>
                            <span class="info-value">${section.summary.analysisTime}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">文件数量:</span>
                            <span class="info-value">${section.summary.totalFiles}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">记录总数:</span>
                            <span class="info-value">${section.summary.totalRecords}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">处理耗时:</span>
                            <span class="info-value">${section.summary.duration}</span>
                        </div>
                    </div>
                </div>
                
                <div class="key-metrics">
                    <h3>关键指标</h3>
                    <div class="metrics-grid">
                        ${metricsHtml}
                    </div>
                </div>
                
                <div class="files-info">
                    <h3>数据文件</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>文件名</th>
                                <th>记录数</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filesHtml}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    /**
     * 生成准确率HTML
     * @param {Object} section - 章节数据
     * @param {boolean} includeCharts - 是否包含图表
     * @returns {string}
     */
    generateAccuracyHTML(section, includeCharts) {
        const optionsHtml = Object.entries(section.byOption)
            .map(([option, accuracy]) => `
                <tr>
                    <td>选项${option}</td>
                    <td>${accuracy.toFixed(2)}%</td>
                    <td>${section.overall.total > 0 ? Math.round((accuracy / 100) * section.overall.total) : 0}</td>
                </tr>
            `).join('');

        let chartsHtml = '';
        if (includeCharts && section.charts) {
            chartsHtml = section.charts.map((chart, index) => `
                <div class="chart-container">
                    <h4>${chart.title}</h4>
                    <canvas id="accuracy-chart-${index}" width="400" height="200"></canvas>
                </div>
            `).join('');
        }

        return `
            <div class="accuracy-content">
                <div class="overall-accuracy">
                    <h3>总体准确率</h3>
                    <div class="accuracy-display">
                        <span class="accuracy-value">${section.overall.accuracy}%</span>
                        <span class="accuracy-detail">${section.overall.correct}/${section.overall.total}</span>
                    </div>
                </div>
                
                <div class="option-accuracy">
                    <h3>各选项准确率</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>选项</th>
                                <th>准确率</th>
                                <th>正确数量</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${optionsHtml}
                        </tbody>
                    </table>
                </div>
                
                ${chartsHtml}
            </div>
        `;
    }

    /**
     * 生成错误HTML
     * @param {Object} section - 章节数据
     * @param {boolean} includeCharts - 是否包含图表
     * @returns {string}
     */
    generateErrorHTML(section, includeCharts) {
        const patternsHtml = Object.entries(section.errorPatterns)
            .map(([pattern, data]) => `
                <tr>
                    <td>${pattern}</td>
                    <td>${data.count}</td>
                    <td>${((data.count / section.summary.totalErrors) * 100).toFixed(1)}%</td>
                </tr>
            `).join('');

        let chartsHtml = '';
        if (includeCharts && section.charts) {
            chartsHtml = section.charts.map((chart, index) => `
                <div class="chart-container">
                    <h4>${chart.title}</h4>
                    <canvas id="error-chart-${index}" width="400" height="200"></canvas>
                </div>
            `).join('');
        }

        return `
            <div class="error-content">
                <div class="error-summary">
                    <h3>错误摘要</h3>
                    <div class="summary-grid">
                        <div class="summary-item">
                            <span class="summary-label">错误总数:</span>
                            <span class="summary-value">${section.summary.totalErrors}</span>
                        </div>
                        <div class="summary-item">
                            <span class="summary-label">错误率:</span>
                            <span class="summary-value">${section.summary.errorRate.toFixed(2)}%</span>
                        </div>
                        <div class="summary-item">
                            <span class="summary-label">最常见错误:</span>
                            <span class="summary-value">${section.summary.mostCommonError || '无'}</span>
                        </div>
                    </div>
                </div>
                
                <div class="error-patterns">
                    <h3>错误模式</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>错误模式</th>
                                <th>次数</th>
                                <th>占比</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${patternsHtml}
                        </tbody>
                    </table>
                </div>
                
                ${chartsHtml}
            </div>
        `;
    }

    /**
     * 生成时间HTML
     * @param {Object} section - 章节数据
     * @param {boolean} includeCharts - 是否包含图表
     * @returns {string}
     */
    generateTimeHTML(section, includeCharts) {
        const weeklyHtml = Object.entries(section.weeklyStats)
            .map(([day, stats]) => `
                <tr>
                    <td>${day}</td>
                    <td>${stats.total}</td>
                    <td>${stats.accuracy.toFixed(1)}%</td>
                </tr>
            `).join('');

        let chartsHtml = '';
        if (includeCharts && section.charts) {
            chartsHtml = section.charts.map((chart, index) => `
                <div class="chart-container">
                    <h4>${chart.title}</h4>
                    <canvas id="time-chart-${index}" width="400" height="200"></canvas>
                </div>
            `).join('');
        }

        return `
            <div class="time-content">
                <div class="time-summary">
                    <h3>时间范围</h3>
                    <p>开始时间: ${TimeUtils.formatDate(section.timeRange.start)}</p>
                    <p>结束时间: ${TimeUtils.formatDate(section.timeRange.end)}</p>
                    <p>总记录数: ${section.totalRecords || 0}</p>
                </div>
                
                <div class="weekly-stats">
                    <h3>按星期统计</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>星期</th>
                                <th>题目数</th>
                                <th>准确率</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${weeklyHtml}
                        </tbody>
                    </table>
                </div>
                
                ${chartsHtml}
            </div>
        `;
    }

    /**
     * 生成类别HTML
     * @param {Object} section - 章节数据
     * @param {boolean} includeCharts - 是否包含图表
     * @returns {string}
     */
    generateCategoryHTML(section, includeCharts) {
        const categoriesHtml = Object.entries(section.categoryStats)
            .slice(0, 20)
            .map(([category, stats]) => `
                <tr>
                    <td>${category}</td>
                    <td>${stats.total}</td>
                    <td>${stats.correct}</td>
                    <td>${stats.accuracy.toFixed(1)}%</td>
                </tr>
            `).join('');

        let chartsHtml = '';
        if (includeCharts && section.charts) {
            chartsHtml = section.charts.map((chart, index) => `
                <div class="chart-container">
                    <h4>${chart.title}</h4>
                    <canvas id="category-chart-${index}" width="400" height="200"></canvas>
                </div>
            `).join('');
        }

        return `
            <div class="category-content">
                <div class="category-summary">
                    <h3>类别摘要</h3>
                    <p>类别总数: ${section.summary.totalCategories}</p>
                    ${section.summary.bestCategory ? `<p>最佳类别: ${section.summary.bestCategory.name} (${section.summary.bestCategory.accuracy.toFixed(2)}%)</p>` : ''}
                    ${section.summary.worstCategory ? `<p>最差类别: ${section.summary.worstCategory.name} (${section.summary.worstCategory.accuracy.toFixed(2)}%)</p>` : ''}
                </div>
                
                <div class="category-details">
                    <h3>类别详情 (前20)</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>类别</th>
                                <th>总数</th>
                                <th>正确</th>
                                <th>准确率</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${categoriesHtml}
                        </tbody>
                    </table>
                </div>
                
                ${chartsHtml}
            </div>
        `;
    }

    /**
     * 生成模型HTML
     * @param {Object} section - 章节数据
     * @param {boolean} includeCharts - 是否包含图表
     * @returns {string}
     */
    generateModelHTML(section, includeCharts) {
        const lengthHtml = Object.entries(section.lengthDistribution)
            .map(([range, count]) => `
                <tr>
                    <td>${range}字符</td>
                    <td>${count}</td>
                    <td>${((count / section.summary.totalResponses) * 100).toFixed(1)}%</td>
                </tr>
            `).join('');

        let chartsHtml = '';
        if (includeCharts && section.charts) {
            chartsHtml = section.charts.map((chart, index) => `
                <div class="chart-container">
                    <h4>${chart.title}</h4>
                    <canvas id="model-chart-${index}" width="400" height="200"></canvas>
                </div>
            `).join('');
        }

        return `
            <div class="model-content">
                <div class="model-summary">
                    <h3>模型回复摘要</h3>
                    <div class="summary-grid">
                        <div class="summary-item">
                            <span class="summary-label">回复总数:</span>
                            <span class="summary-value">${section.summary.totalResponses}</span>
                        </div>
                        <div class="summary-item">
                            <span class="summary-label">平均长度:</span>
                            <span class="summary-value">${section.summary.averageLength.toFixed(0)}字符</span>
                        </div>
                        <div class="summary-item">
                            <span class="summary-label">长度范围:</span>
                            <span class="summary-value">${section.summary.lengthRange.min}-${section.summary.lengthRange.max}字符</span>
                        </div>
                        <div class="summary-item">
                            <span class="summary-label">高置信度:</span>
                            <span class="summary-value">${section.summary.confidenceIndicators.high}条</span>
                        </div>
                    </div>
                </div>
                
                <div class="length-distribution">
                    <h3>回复长度分布</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>长度范围</th>
                                <th>数量</th>
                                <th>占比</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${lengthHtml}
                        </tbody>
                    </table>
                </div>
                
                ${chartsHtml}
            </div>
        `;
    }

    /**
     * 获取报告CSS
     * @returns {string}
     */
    getReportCSS() {
        return `
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                line-height: 1.6;
                color: #333;
                background-color: #f5f5f5;
            }
            
            .report-container {
                max-width: 1200px;
                margin: 0 auto;
                background: white;
                box-shadow: 0 0 20px rgba(0,0,0,0.1);
            }
            
            .report-header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 2rem;
                text-align: center;
            }
            
            .report-header h1 {
                font-size: 2.5rem;
                margin-bottom: 1rem;
            }
            
            .report-meta p {
                margin: 0.5rem 0;
                opacity: 0.9;
            }
            
            .report-content {
                padding: 2rem;
            }
            
            .report-section {
                margin-bottom: 3rem;
                border-bottom: 1px solid #eee;
                padding-bottom: 2rem;
            }
            
            .report-section:last-child {
                border-bottom: none;
            }
            
            .report-section h2 {
                color: #2c3e50;
                font-size: 1.8rem;
                margin-bottom: 1.5rem;
                border-left: 4px solid #3498db;
                padding-left: 1rem;
            }
            
            .report-section h3 {
                color: #34495e;
                font-size: 1.3rem;
                margin: 1.5rem 0 1rem 0;
            }
            
            .report-section h4 {
                color: #7f8c8d;
                font-size: 1.1rem;
                margin: 1rem 0 0.5rem 0;
            }
            
            .info-grid, .metrics-grid, .summary-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
                gap: 1rem;
                margin: 1rem 0;
            }
            
            .info-item, .metric-item, .summary-item {
                background: #f8f9fa;
                padding: 1rem;
                border-radius: 8px;
                border-left: 4px solid #3498db;
            }
            
            .info-label, .metric-label, .summary-label {
                font-weight: 600;
                color: #2c3e50;
                display: block;
                margin-bottom: 0.5rem;
            }
            
            .info-value, .metric-value, .summary-value {
                font-size: 1.1rem;
                color: #27ae60;
            }
            
            .data-table {
                width: 100%;
                border-collapse: collapse;
                margin: 1rem 0;
                background: white;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            
            .data-table th,
            .data-table td {
                padding: 0.75rem;
                text-align: left;
                border-bottom: 1px solid #ddd;
            }
            
            .data-table th {
                background: #f8f9fa;
                font-weight: 600;
                color: #2c3e50;
            }
            
            .data-table tr:hover {
                background: #f8f9fa;
            }
            
            .accuracy-display {
                text-align: center;
                padding: 2rem;
                background: linear-gradient(135deg, #27ae60, #2ecc71);
                color: white;
                border-radius: 12px;
                margin: 1rem 0;
            }
            
            .accuracy-value {
                font-size: 3rem;
                font-weight: bold;
                display: block;
            }
            
            .accuracy-detail {
                font-size: 1.2rem;
                opacity: 0.9;
            }
            
            .chart-container {
                margin: 2rem 0;
                padding: 1rem;
                background: white;
                border-radius: 8px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            
            .chart-container h4 {
                text-align: center;
                margin-bottom: 1rem;
                color: #2c3e50;
            }
            
            .error-message {
                background: #f8d7da;
                color: #721c24;
                padding: 1rem;
                border-radius: 8px;
                border-left: 4px solid #dc3545;
            }
            
            .report-footer {
                background: #2c3e50;
                color: white;
                text-align: center;
                padding: 1rem;
            }
            
            .report-footer p {
                margin: 0.5rem 0;
                opacity: 0.8;
            }
            
            @media print {
                .report-container {
                    box-shadow: none;
                }
                
                .report-section {
                    page-break-inside: avoid;
                }
                
                .chart-container {
                    page-break-inside: avoid;
                }
            }
            
            @media (max-width: 768px) {
                .report-content {
                    padding: 1rem;
                }
                
                .report-header {
                    padding: 1rem;
                }
                
                .report-header h1 {
                    font-size: 1.8rem;
                }
                
                .info-grid, .metrics-grid, .summary-grid {
                    grid-template-columns: 1fr;
                }
                
                .data-table {
                    font-size: 0.9rem;
                }
                
                .accuracy-value {
                    font-size: 2rem;
                }
            }
        `;
    }

    /**
     * 获取图表脚本
     * @param {Object} report - 报告对象
     * @returns {string}
     */
    getChartScripts(report) {
        let scripts = '<script>';
        
        report.sections.forEach(sectionKey => {
            const section = report.content[sectionKey];
            if (section && section.charts) {
                section.charts.forEach((chart, index) => {
                    const canvasId = `${sectionKey}-chart-${index}`;
                    scripts += `
                        try {
                            const ctx${sectionKey}${index} = document.getElementById('${canvasId}').getContext('2d');
                            new Chart(ctx${sectionKey}${index}, {
                                type: '${chart.type}',
                                data: ${JSON.stringify(chart.data)},
                                options: {
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: {
                                            position: 'top'
                                        }
                                    },
                                    ${chart.options ? JSON.stringify(chart.options).slice(1, -1) : ''}
                                }
                            });
                        } catch (e) {
                            console.error('Chart creation failed:', e);
                        }
                    `;
                });
            }
        });
        
        scripts += '</script>';
        return scripts;
    }

    /**
     * 获取章节名称
     * @param {string} sectionKey - 章节键
     * @returns {string}
     */
    getSectionName(sectionKey) {
        const names = {
            overview: '概览',
            accuracy: '准确率分析',
            errors: '错误分析',
            time: '时间分析',
            category: '类别分析',
            model: '模型分析'
        };
        return names[sectionKey] || sectionKey;
    }

    /**
     * 分析完成事件处理
     * @param {Object} analysis - 分析结果
     */
    onAnalysisComplete(analysis) {
        // 可以在这里自动提示用户生成报告
        this.showAlert('info', `分析"${analysis.name}"已完成，可以生成报告`);
    }

    /**
     * 添加分析结果到报告组件
     * @param {Object} analysisData - 分析数据
     */
    addAnalysisResult(analysisData) {
        // 自动生成默认报告配置
        const config = {
            analysisId: analysisData.id,  // 添加分析ID
            name: `${analysisData.name} - 分析报告`,
            template: 'summary',
            sections: ['overview', 'accuracy', 'errors'],
            includeCharts: true,
            title: `${analysisData.name} - 分析报告`,
            description: `自动生成的分析报告 - ${new Date().toLocaleString()}`
        };
        
        // 异步生成报告
        this.generateReport(config).then(report => {
            if (report) {
                this.showAlert('success', `报告"${report.title}"已自动生成`);
                this.updateUI();
            }
        }).catch(error => {
            console.error('自动生成报告失败:', error);
            this.showAlert('error', '自动生成报告失败');
        });
    }

    /**
     * 查看报告
     * @param {string} reportId - 报告ID
     */
    viewReport(reportId) {
        const report = this.reports.find(r => r.id === reportId);
        if (!report) {
            this.showAlert('error', '找不到指定的报告');
            return;
        }

        if (report.status !== 'completed') {
            this.showAlert('warning', '报告尚未生成完成');
            return;
        }

        // 创建报告预览窗口
        const previewWindow = window.open('', '_blank', 'width=1200,height=800,scrollbars=yes');
        if (previewWindow) {
            previewWindow.document.write(report.html);
            previewWindow.document.close();
        } else {
            this.showAlert('error', '无法打开预览窗口，请检查浏览器弹窗设置');
        }
    }

    /**
     * 导出报告
     * @param {string} reportId - 报告ID
     * @param {string} format - 导出格式
     */
    exportReport(reportId, format = 'html') {
        const report = this.reports.find(r => r.id === reportId);
        if (!report) {
            this.showAlert('error', '找不到指定的报告');
            return;
        }

        if (report.status !== 'completed') {
            this.showAlert('warning', '报告尚未生成完成');
            return;
        }

        try {
            switch (format.toLowerCase()) {
                case 'html':
                    this.exportAsHTML(report);
                    break;
                case 'pdf':
                    this.exportAsPDF(report);
                    break;
                case 'json':
                    this.exportAsJSON(report);
                    break;
                default:
                    this.showAlert('error', '不支持的导出格式');
            }
        } catch (error) {
            console.error('导出报告失败:', error);
            this.showAlert('error', `导出失败: ${error.message}`);
        }
    }

    /**
     * 导出为HTML
     * @param {Object} report - 报告对象
     */
    exportAsHTML(report) {
        const blob = new Blob([report.html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${report.name}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        this.showAlert('success', 'HTML报告导出成功');
    }

    /**
     * 导出为PDF
     * @param {Object} report - 报告对象
     */
    exportAsPDF(report) {
        // 创建隐藏的iframe用于打印
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        document.body.appendChild(iframe);
        
        const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
        iframeDoc.write(report.html);
        iframeDoc.close();
        
        // 等待内容加载完成后打印
        setTimeout(() => {
            iframe.contentWindow.print();
            setTimeout(() => {
                document.body.removeChild(iframe);
            }, 1000);
        }, 500);
        
        this.showAlert('info', '请在打印对话框中选择"另存为PDF"');
    }

    /**
     * 导出为JSON
     * @param {Object} report - 报告对象
     */
    exportAsJSON(report) {
        const exportData = {
            report: {
                id: report.id,
                name: report.name,
                analysisId: report.analysisId,
                analysisName: report.analysisName,
                template: report.template,
                sections: report.sections,
                createdAt: report.createdAt,
                generatedAt: report.generatedAt,
                duration: report.duration
            },
            content: report.content,
            metadata: {
                exportedAt: new Date().toISOString(),
                version: '1.0'
            }
        };
        
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${report.name}_data.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        this.showAlert('success', 'JSON数据导出成功');
    }

    /**
     * 删除报告
     * @param {string} reportId - 报告ID
     */
    deleteReport(reportId) {
        const reportIndex = this.reports.findIndex(r => r.id === reportId);
        if (reportIndex === -1) {
            this.showAlert('error', '找不到指定的报告');
            return;
        }

        const report = this.reports[reportIndex];
        
        if (confirm(`确定要删除报告"${report.name}"吗？此操作不可撤销。`)) {
            this.reports.splice(reportIndex, 1);
            this.saveReportsToStorage();
            this.updateUI();
            this.showAlert('success', '报告删除成功');
            
            // 触发报告删除事件
            this.eventEmitter.emit(EVENTS.REPORT_DELETED, report);
        }
    }

    /**
     * 获取报告列表
     * @returns {Array}
     */
    getReports() {
        return [...this.reports];
    }

    /**
     * 获取指定报告
     * @param {string} reportId - 报告ID
     * @returns {Object|null}
     */
    getReport(reportId) {
        return this.reports.find(r => r.id === reportId) || null;
    }

    /**
     * 清空所有报告
     */
    clearAllReports() {
        if (this.reports.length === 0) {
            this.showAlert('info', '没有报告需要清空');
            return;
        }

        if (confirm(`确定要清空所有${this.reports.length}个报告吗？此操作不可撤销。`)) {
            this.reports = [];
            this.saveReportsToStorage();
            this.updateUI();
            this.showAlert('success', '所有报告已清空');
            
            // 触发报告清空事件
            this.eventEmitter.emit(EVENTS.REPORTS_CLEARED);
        }
    }

    /**
     * 更新UI
     */
    updateUI() {
        this.updateReportsList();
        this.updateReportsStats();
    }

    /**
     * 更新报告列表
     */
    updateReportsList() {
        const container = DOMUtils.$('#reports-list');
        if (!container) return;

        if (this.reports.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📊</div>
                    <h3>暂无报告</h3>
                    <p>完成数据分析后，可以生成报告</p>
                </div>
            `;
            return;
        }

        const reportsHtml = this.reports
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(report => this.createReportCard(report))
            .join('');

        container.innerHTML = reportsHtml;
    }

    /**
     * 创建报告卡片
     * @param {Object} report - 报告对象
     * @returns {string}
     */
    createReportCard(report) {
        const statusClass = {
            generating: 'status-generating',
            completed: 'status-completed',
            failed: 'status-failed'
        }[report.status] || 'status-unknown';

        const statusText = {
            generating: '生成中',
            completed: '已完成',
            failed: '生成失败'
        }[report.status] || '未知状态';

        const templateName = this.reportTemplates[report.template]?.name || report.template;
        const sectionsText = (report.sections && Array.isArray(report.sections)) 
            ? report.sections.map(s => this.getSectionName(s)).join('、')
            : '未知内容';

        return `
            <div class="report-card" data-report-id="${report.id}">
                <div class="report-header">
                    <h4 class="report-title">${report.name}</h4>
                    <span class="report-status ${statusClass}">${statusText}</span>
                </div>
                
                <div class="report-info">
                    <div class="info-row">
                        <span class="info-label">基于分析:</span>
                        <span class="info-value">${report.analysisName}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">报告模板:</span>
                        <span class="info-value">${templateName}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">包含章节:</span>
                        <span class="info-value">${sectionsText}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">创建时间:</span>
                        <span class="info-value">${TimeUtils.formatDate(new Date(report.createdAt))}</span>
                    </div>
                    ${report.generatedAt ? `
                        <div class="info-row">
                            <span class="info-label">生成时间:</span>
                            <span class="info-value">${TimeUtils.formatDate(new Date(report.generatedAt))}</span>
                        </div>
                    ` : ''}
                    ${report.duration ? `
                        <div class="info-row">
                            <span class="info-label">生成耗时:</span>
                            <span class="info-value">${(report.duration / 1000).toFixed(2)}秒</span>
                        </div>
                    ` : ''}
                    ${report.error ? `
                        <div class="info-row error">
                            <span class="info-label">错误信息:</span>
                            <span class="info-value">${report.error}</span>
                        </div>
                    ` : ''}
                </div>
                
                <div class="report-actions">
                    ${report.status === 'completed' ? `
                        <button class="btn btn-primary btn-sm view-report-btn" data-report-id="${report.id}">
                            <i class="icon-eye"></i> 查看
                        </button>
                        <div class="dropdown">
                            <button class="btn btn-secondary btn-sm dropdown-toggle" data-toggle="dropdown">
                                <i class="icon-download"></i> 导出
                            </button>
                            <div class="dropdown-menu">
                                <button class="dropdown-item export-report-btn" data-report-id="${report.id}" data-format="html">
                                    导出为HTML
                                </button>
                                <button class="dropdown-item export-report-btn" data-report-id="${report.id}" data-format="pdf">
                                    导出为PDF
                                </button>
                                <button class="dropdown-item export-report-btn" data-report-id="${report.id}" data-format="json">
                                    导出为JSON
                                </button>
                            </div>
                        </div>
                    ` : ''}
                    <button class="btn btn-danger btn-sm delete-report-btn" data-report-id="${report.id}">
                        <i class="icon-trash"></i> 删除
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * 更新报告统计
     */
    updateReportsStats() {
        const statsContainer = DOMUtils.$('#reports-stats');
        if (!statsContainer) return;

        const total = this.reports.length;
        const completed = this.reports.filter(r => r.status === 'completed').length;
        const generating = this.reports.filter(r => r.status === 'generating').length;
        const failed = this.reports.filter(r => r.status === 'failed').length;

        statsContainer.innerHTML = `
            <div class="stats-grid">
                <div class="stat-item">
                    <span class="stat-value">${total}</span>
                    <span class="stat-label">总报告数</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${completed}</span>
                    <span class="stat-label">已完成</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${generating}</span>
                    <span class="stat-label">生成中</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${failed}</span>
                    <span class="stat-label">生成失败</span>
                </div>
            </div>
        `;
    }

    /**
     * 显示进度
     * @param {boolean} show - 是否显示
     */
    showProgress(show) {
        const progressContainer = DOMUtils.$('#report-progress');
        if (!progressContainer) return;

        if (show) {
            DOMUtils.removeClass(progressContainer, 'hidden');
        } else {
            DOMUtils.addClass(progressContainer, 'hidden');
        }
    }

    /**
     * 更新进度
     * @param {number} percent - 进度百分比
     * @param {string} message - 进度消息
     */
    updateProgress(percent, message) {
        const progressBar = DOMUtils.$('#report-progress-bar');
        const progressText = DOMUtils.$('#report-progress-text');
        
        if (progressBar) {
            progressBar.style.width = `${percent}%`;
        }
        
        if (progressText) {
            progressText.textContent = message;
        }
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
        setTimeout(() => {
            if (alert.parentNode) {
                container.removeChild(alert);
            }
        }, 5000);
    }

    /**
     * 保存报告到本地存储
     */
    saveReportsToStorage() {
        try {
            const reportsData = this.reports.map(report => ({
                ...report,
                // 不保存HTML内容到localStorage，太大了
                html: undefined
            }));
            StorageUtils.setItem(STORAGE_KEYS.REPORTS, reportsData);
        } catch (error) {
            console.error('保存报告到本地存储失败:', error);
        }
    }

    /**
     * 从本地存储加载报告
     */
    loadStoredReports() {
        try {
            const storedReports = StorageUtils.getItem(STORAGE_KEYS.REPORTS) || [];
            // 确保storedReports是数组
            const reportsArray = Array.isArray(storedReports) ? storedReports : [];
            this.reports = reportsArray.filter(report => {
                // 过滤掉生成中的报告（页面刷新后这些报告应该被清理）
                return report.status !== 'generating';
            });
        } catch (error) {
            console.error('从本地存储加载报告失败:', error);
            this.reports = [];
        }
    }

    /**
     * 销毁组件
     */
    destroy() {
        // 清理图表实例
        this.chartInstances.forEach(chart => {
            if (chart && typeof chart.destroy === 'function') {
                chart.destroy();
            }
        });
        this.chartInstances.clear();
        
        // 清理事件监听器
        this.eventEmitter.removeAllListeners();
        
        // 重置状态
        this.reports = [];
        this.currentReport = null;
        this.isGenerating = false;
    }
}

// 导出组件
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ReportComponent;
} else {
    window.ReportComponent = ReportComponent;
}