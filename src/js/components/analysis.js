/**
 * 数据分析组件
 * @fileoverview 处理数据集的分析功能，包括准确率计算、错误分析、时间分析等
 */

class AnalysisComponent {
    constructor() {
        this.analysisResults = [];
        this.currentAnalysis = null;
        this.isAnalyzing = false;
        this.eventEmitter = new EventEmitter();
        this.selectedFiles = []; // 用户选择的文件
        this.analysisTypes = {
            accuracy: {
                name: '准确率分析',
                description: '计算整体准确率和各类别准确率',
                enabled: true
            },
            error: {
                name: '错误分析',
                description: '分析错误类型和分布',
                enabled: true
            },
            category: {
                name: '类别分析',
                description: '按属性分类进行分析',
                enabled: true
            },
            model: {
                name: '模型分析',
                description: '分析模型回复质量和特征',
                enabled: true
            },
            custom: {
                name: '自定义分析',
                description: 'AI定制规则',
                enabled: false,
                comingSoon: true
            }
        };
        this.init();
    }

    /**
     * 初始化组件
     */
    init() {
        this.bindEvents();
        this.loadStoredAnalysis();
        this.updateUI();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 开始分析按钮
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('start-analysis-btn')) {
                this.startAnalysis();
            }
        });

        // 分析类型选择
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.classList.contains('analysis-type-checkbox')) {
                const type = e.target.dataset.type;
                this.analysisTypes[type].enabled = e.target.checked;
            }
        });

        // 查看详细结果
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('view-details-btn')) {
                const analysisId = e.target.dataset.analysisId;
                this.showAnalysisDetails(analysisId);
            }
        });

        // 导出结果
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('export-analysis-btn')) {
                const analysisId = e.target.dataset.analysisId;
                this.exportAnalysis(analysisId);
            }
        });

        // 删除分析
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('delete-analysis-btn')) {
                const analysisId = e.target.dataset.analysisId;
                this.deleteAnalysis(analysisId);
            }
        });

        // 文件选择
        DOMUtils.on(document, 'change', (e) => {
            if (e.target.classList.contains('file-selection-checkbox')) {
                const fileId = e.target.dataset.fileId;
                if (e.target.checked) {
                    if (!this.selectedFiles.includes(fileId)) {
                        this.selectedFiles.push(fileId);
                    }
                } else {
                    this.selectedFiles = this.selectedFiles.filter(id => id !== fileId);
                }
                this.updateAnalysisButton();
            }
        });

        // 全选/取消全选
        DOMUtils.on(document, 'click', (e) => {
            if (e.target.classList.contains('select-all-files-btn')) {
                this.selectAllFiles();
            } else if (e.target.classList.contains('deselect-all-files-btn')) {
                this.deselectAllFiles();
            }
        });
    }

    /**
     * 开始分析
     */
    async startAnalysis() {
        // 获取上传组件实例
        const uploadComponent = window.uploadComponent;
        if (!uploadComponent) {
            this.showAlert('error', '请先初始化上传组件');
            return;
        }

        const validFiles = uploadComponent.getValidFiles();
        if (validFiles.length === 0) {
            this.showAlert('warning', '请先上传并确认有效的数据文件');
            return;
        }

        // 检查是否选择了文件
        if (this.selectedFiles.length === 0) {
            this.showAlert('warning', '请选择要分析的文件');
            return;
        }

        // 获取选中的文件
        const selectedValidFiles = validFiles.filter(file => this.selectedFiles.includes(file.id));
        if (selectedValidFiles.length === 0) {
            this.showAlert('warning', '选中的文件中没有有效文件');
            return;
        }

        this.isAnalyzing = true;
        this.showProgress(true);

        try {
            // 合并选中文件的数据
            const allRecords = this.mergeFileRecords(selectedValidFiles);
            
            // 创建分析对象
            const analysis = {
                id: DataUtils.generateId('analysis'),
                name: `分析_${TimeUtils.formatDate(new Date(), 'YYYY-MM-DD_HH-mm-ss')}`,
                startTime: new Date().toISOString(),
                files: selectedValidFiles.map(f => ({ id: f.id, name: f.name, recordCount: f.format.statistics.validRecords })),
                totalRecords: allRecords.length,
                results: {},
                status: 'running'
            };

            this.currentAnalysis = analysis;
            this.updateProgress(10, '准备数据...');

            // 执行各种分析
            const enabledTypes = Object.keys(this.analysisTypes).filter(type => this.analysisTypes[type].enabled);
            
            for (let i = 0; i < enabledTypes.length; i++) {
                const type = enabledTypes[i];
                const progress = 10 + (i / enabledTypes.length) * 80;
                this.updateProgress(progress, `正在进行${this.analysisTypes[type].name}...`);
                
                analysis.results[type] = await this.performAnalysis(type, allRecords);
            }

            // 完成分析
            analysis.endTime = new Date().toISOString();
            analysis.duration = new Date(analysis.endTime) - new Date(analysis.startTime);
            analysis.status = 'completed';

            this.analysisResults.push(analysis);
            this.currentAnalysis = null;

            this.updateProgress(100, '分析完成！');
            this.showAlert('success', '数据分析完成');

            // 触发分析完成事件
            this.eventEmitter.emit(EVENTS.ANALYSIS_COMPLETE, analysis);

        } catch (error) {
            console.error('分析失败:', error);
            this.showAlert('error', `分析失败: ${error.message}`);
            
            if (this.currentAnalysis) {
                this.currentAnalysis.status = 'failed';
                this.currentAnalysis.error = error.message;
            }
        } finally {
            this.isAnalyzing = false;
            this.showProgress(false);
            this.updateUI();
            this.saveAnalysisToStorage();
        }
    }

    /**
     * 合并文件记录
     * @param {Array} files - 文件列表
     * @returns {Array}
     */
    mergeFileRecords(files) {
        const allRecords = [];
        
        // 确保files是数组
        if (!Array.isArray(files)) {
            console.error('mergeFileRecords: files参数不是数组', files);
            return allRecords;
        }
        
        files.forEach(file => {
            // 检查文件对象和格式数据是否存在
            if (!file || !file.format) {
                console.error('mergeFileRecords: 文件格式数据无效', file);
                return;
            }
            
            // records可能在file.format.records或file.format根级别
            const records = file.format.records || [];
            if (!Array.isArray(records)) {
                console.error('mergeFileRecords: records不是数组', file);
                return;
            }
            
            records.forEach(record => {
                if (record && record.isValid) {
                    allRecords.push({
                        ...record,
                        fileName: file.name,
                        fileId: file.id
                    });
                }
            });
        });

        return allRecords;
    }

    /**
     * 执行特定类型的分析
     * @param {string} type - 分析类型
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    async performAnalysis(type, records) {
        switch (type) {
            case 'accuracy':
                return this.performAccuracyAnalysis(records);
            case 'error':
                return this.performErrorAnalysis(records);
            case 'category':
                return this.performCategoryAnalysis(records);
            case 'model':
                return this.performModelAnalysis(records);
            case 'custom':
                throw new Error('自定义分析功能即将推出');
            default:
                throw new Error(`未知的分析类型: ${type}`);
        }
    }

    /**
     * 准确率分析
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    performAccuracyAnalysis(records) {
        const total = records.length;
        const correct = records.filter(r => r.正确答案 === r.预测答案).length;
        const accuracy = total > 0 ? (correct / total) * 100 : 0;

        // 按选项统计
        const optionStats = {};
        const optionAccuracy = {};
        
        records.forEach(record => {
            const correct = record.正确答案;
            const predicted = record.预测答案;
            
            // 统计正确答案分布
            if (!optionStats[correct]) {
                optionStats[correct] = { total: 0, correct: 0 };
            }
            optionStats[correct].total++;
            
            if (correct === predicted) {
                optionStats[correct].correct++;
            }
        });

        // 计算各选项准确率
        Object.keys(optionStats).forEach(option => {
            const stats = optionStats[option];
            optionAccuracy[option] = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        // 混淆矩阵
        const confusionMatrix = this.buildConfusionMatrix(records);

        return {
            overall: {
                total,
                correct,
                accuracy: parseFloat(accuracy.toFixed(2))
            },
            byOption: optionAccuracy,
            optionStats,
            confusionMatrix,
            summary: `总体准确率: ${accuracy.toFixed(2)}%，正确${correct}/${total}题`
        };
    }

    /**
     * 构建混淆矩阵
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    buildConfusionMatrix(records) {
        const matrix = {};
        const options = [...new Set([...records.map(r => r.正确答案), ...records.map(r => r.预测答案)])].sort();
        
        // 初始化矩阵
        options.forEach(actual => {
            matrix[actual] = {};
            options.forEach(predicted => {
                matrix[actual][predicted] = 0;
            });
        });

        // 填充矩阵
        records.forEach(record => {
            const actual = record.正确答案;
            const predicted = record.预测答案;
            matrix[actual][predicted]++;
        });

        return {
            matrix,
            options
        };
    }

    /**
     * 错误分析
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    performErrorAnalysis(records) {
        const errors = records.filter(r => r.正确答案 !== r.预测答案);
        const errorPatterns = {};
        const errorsByOption = {};

        errors.forEach(record => {
            const pattern = `${record.正确答案}->${record.预测答案}`;
            
            if (!errorPatterns[pattern]) {
                errorPatterns[pattern] = {
                    count: 0,
                    examples: []
                };
            }
            
            errorPatterns[pattern].count++;
            if (errorPatterns[pattern].examples.length < 5) {
                errorPatterns[pattern].examples.push({
                    题目: record.题目,
                    属性: record.属性,
                    时间: record.时间
                });
            }

            // 按正确答案统计错误
            if (!errorsByOption[record.正确答案]) {
                errorsByOption[record.正确答案] = 0;
            }
            errorsByOption[record.正确答案]++;
        });

        // 排序错误模式
        const sortedPatterns = Object.entries(errorPatterns)
            .sort(([,a], [,b]) => b.count - a.count)
            .slice(0, 10);

        return {
            totalErrors: errors.length,
            errorRate: records.length > 0 ? (errors.length / records.length) * 100 : 0,
            errorPatterns: Object.fromEntries(sortedPatterns),
            errorsByOption,
            mostCommonError: sortedPatterns[0] ? sortedPatterns[0][0] : null,
            summary: `共${errors.length}个错误，错误率${((errors.length / records.length) * 100).toFixed(2)}%`
        };
    }

    /**
     * 时间分析
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    performTimeAnalysis(records) {
        const timeData = records.map(record => {
            const time = new Date(record.时间);
            return {
                ...record,
                timestamp: time.getTime(),
                hour: time.getHours(),
                date: time.toDateString(),
                dayOfWeek: time.getDay()
            };
        }).filter(r => !isNaN(r.timestamp));

        if (timeData.length === 0) {
            return {
                summary: '无有效时间数据'
            };
        }

        // 按小时统计
        const hourlyStats = {};
        for (let i = 0; i < 24; i++) {
            hourlyStats[i] = { total: 0, correct: 0 };
        }

        // 按日期统计
        const dailyStats = {};
        
        // 按星期统计
        const weeklyStats = {};
        const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        weekDays.forEach((day, index) => {
            weeklyStats[day] = { total: 0, correct: 0 };
        });

        timeData.forEach(record => {
            const isCorrect = record.正确答案 === record.预测答案;
            
            // 小时统计
            hourlyStats[record.hour].total++;
            if (isCorrect) hourlyStats[record.hour].correct++;
            
            // 日期统计
            if (!dailyStats[record.date]) {
                dailyStats[record.date] = { total: 0, correct: 0 };
            }
            dailyStats[record.date].total++;
            if (isCorrect) dailyStats[record.date].correct++;
            
            // 星期统计
            const dayName = weekDays[record.dayOfWeek];
            weeklyStats[dayName].total++;
            if (isCorrect) weeklyStats[dayName].correct++;
        });

        // 计算准确率
        Object.keys(hourlyStats).forEach(hour => {
            const stats = hourlyStats[hour];
            stats.accuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        Object.keys(dailyStats).forEach(date => {
            const stats = dailyStats[date];
            stats.accuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        Object.keys(weeklyStats).forEach(day => {
            const stats = weeklyStats[day];
            stats.accuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        // 时间范围
        const timestamps = timeData.map(r => r.timestamp);
        const timeRange = {
            start: new Date(Math.min(...timestamps)),
            end: new Date(Math.max(...timestamps)),
            span: Math.max(...timestamps) - Math.min(...timestamps)
        };

        return {
            timeRange,
            hourlyStats,
            dailyStats,
            weeklyStats,
            totalRecords: timeData.length,
            summary: `时间跨度: ${TimeUtils.formatDate(timeRange.start)} 至 ${TimeUtils.formatDate(timeRange.end)}`
        };
    }

    /**
     * 类别分析
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    performCategoryAnalysis(records) {
        const categoryStats = {};
        
        records.forEach(record => {
            const attributes = record.属性.split('；').map(attr => attr.trim()).filter(attr => attr);
            
            attributes.forEach(attr => {
                if (!categoryStats[attr]) {
                    categoryStats[attr] = {
                        total: 0,
                        correct: 0,
                        accuracy: 0,
                        examples: []
                    };
                }
                
                categoryStats[attr].total++;
                if (record.正确答案 === record.预测答案) {
                    categoryStats[attr].correct++;
                }
                
                // 添加示例
                if (categoryStats[attr].examples.length < 3) {
                    categoryStats[attr].examples.push({
                        题目: record.题目,
                        正确答案: record.正确答案,
                        预测答案: record.预测答案
                    });
                }
            });
        });

        // 计算准确率
        Object.keys(categoryStats).forEach(category => {
            const stats = categoryStats[category];
            stats.accuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        // 排序
        const sortedCategories = Object.entries(categoryStats)
            .sort(([,a], [,b]) => b.total - a.total);

        // 找出表现最好和最差的类别
        const bestCategory = sortedCategories.reduce((best, [name, stats]) => 
            stats.accuracy > best.accuracy ? { name, ...stats } : best, 
            { accuracy: -1 }
        );

        const worstCategory = sortedCategories.reduce((worst, [name, stats]) => 
            stats.accuracy < worst.accuracy ? { name, ...stats } : worst, 
            { accuracy: 101 }
        );

        return {
            categoryStats: Object.fromEntries(sortedCategories),
            totalCategories: Object.keys(categoryStats).length,
            bestCategory: bestCategory.accuracy >= 0 ? bestCategory : null,
            worstCategory: worstCategory.accuracy <= 100 ? worstCategory : null,
            summary: `共${Object.keys(categoryStats).length}个类别，最佳类别准确率${bestCategory.accuracy?.toFixed(2)}%`
        };
    }

    /**
     * 模型分析
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    performModelAnalysis(records) {
        const responseStats = {
            totalResponses: records.length,
            averageLength: 0,
            lengthDistribution: {},
            answerPatterns: {},
            confidenceIndicators: {
                high: 0,
                medium: 0,
                low: 0
            }
        };

        let totalLength = 0;
        const lengths = [];

        records.forEach(record => {
            const response = record.大模型完整回复;
            const length = response.length;
            
            totalLength += length;
            lengths.push(length);
            
            // 长度分布
            const lengthRange = this.getLengthRange(length);
            if (!responseStats.lengthDistribution[lengthRange]) {
                responseStats.lengthDistribution[lengthRange] = 0;
            }
            responseStats.lengthDistribution[lengthRange]++;
            
            // 答案模式分析
            const answerPattern = this.extractAnswerPattern(response);
            if (!responseStats.answerPatterns[answerPattern]) {
                responseStats.answerPatterns[answerPattern] = 0;
            }
            responseStats.answerPatterns[answerPattern]++;
            
            // 置信度指标
            const confidence = this.analyzeConfidence(response);
            responseStats.confidenceIndicators[confidence]++;
        });

        responseStats.averageLength = totalLength / records.length;
        responseStats.medianLength = this.calculateMedian(lengths);
        responseStats.lengthRange = {
            min: Math.min(...lengths),
            max: Math.max(...lengths)
        };

        // 分析回复质量与准确率的关系
        const qualityAccuracy = this.analyzeQualityAccuracy(records);

        return {
            ...responseStats,
            qualityAccuracy,
            summary: `平均回复长度${responseStats.averageLength.toFixed(0)}字符，高置信度回复${responseStats.confidenceIndicators.high}条`
        };
    }

    /**
     * 获取长度范围
     * @param {number} length - 长度
     * @returns {string}
     */
    getLengthRange(length) {
        if (length < 50) return '0-50';
        if (length < 100) return '50-100';
        if (length < 200) return '100-200';
        if (length < 500) return '200-500';
        return '500+';
    }

    /**
     * 提取答案模式
     * @param {string} response - 回复内容
     * @returns {string}
     */
    extractAnswerPattern(response) {
        if (response.includes('Answer:')) return 'Answer:';
        if (response.includes('答案：') || response.includes('答案:')) return '答案：';
        if (/[A-Z]$/.test(response.trim())) return '直接答案';
        return '其他';
    }

    /**
     * 分析置信度
     * @param {string} response - 回复内容
     * @returns {string}
     */
    analyzeConfidence(response) {
        const highConfidenceWords = ['确定', '明确', '显然', 'clearly', 'definitely', 'certainly'];
        const lowConfidenceWords = ['可能', '也许', '大概', 'maybe', 'possibly', 'might'];
        
        const hasHighConfidence = highConfidenceWords.some(word => response.includes(word));
        const hasLowConfidence = lowConfidenceWords.some(word => response.includes(word));
        
        if (hasHighConfidence && !hasLowConfidence) return 'high';
        if (hasLowConfidence && !hasHighConfidence) return 'low';
        return 'medium';
    }

    /**
     * 分析质量与准确率关系
     * @param {Array} records - 记录数组
     * @returns {Object}
     */
    analyzeQualityAccuracy(records) {
        const qualityMetrics = records.map(record => {
            const response = record.大模型完整回复;
            const isCorrect = record.正确答案 === record.预测答案;
            
            return {
                length: response.length,
                confidence: this.analyzeConfidence(response),
                isCorrect
            };
        });

        // 按长度分组分析准确率
        const lengthAccuracy = {};
        const confidenceAccuracy = { high: { total: 0, correct: 0 }, medium: { total: 0, correct: 0 }, low: { total: 0, correct: 0 } };

        qualityMetrics.forEach(metric => {
            const lengthRange = this.getLengthRange(metric.length);
            if (!lengthAccuracy[lengthRange]) {
                lengthAccuracy[lengthRange] = { total: 0, correct: 0 };
            }
            
            lengthAccuracy[lengthRange].total++;
            confidenceAccuracy[metric.confidence].total++;
            
            if (metric.isCorrect) {
                lengthAccuracy[lengthRange].correct++;
                confidenceAccuracy[metric.confidence].correct++;
            }
        });

        // 计算准确率
        Object.keys(lengthAccuracy).forEach(range => {
            const stats = lengthAccuracy[range];
            stats.accuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        Object.keys(confidenceAccuracy).forEach(level => {
            const stats = confidenceAccuracy[level];
            stats.accuracy = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
        });

        return {
            lengthAccuracy,
            confidenceAccuracy
        };
    }

    /**
     * 计算中位数
     * @param {Array} numbers - 数字数组
     * @returns {number}
     */
    calculateMedian(numbers) {
        const sorted = [...numbers].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    }

    /**
     * 显示分析详情
     * @param {string} analysisId - 分析ID
     */
    showAnalysisDetails(analysisId) {
        const analysis = this.analysisResults.find(a => a.id === analysisId);
        if (!analysis) return;

        const modal = this.createAnalysisModal(analysis);
        document.body.appendChild(modal);
        DOMUtils.addClass(modal, 'active');
    }

    /**
     * 创建分析模态框
     * @param {Object} analysis - 分析对象
     * @returns {Element}
     */
    createAnalysisModal(analysis) {
        const modal = DOMUtils.createElement('div', {
            className: 'modal-overlay analysis-modal',
            id: 'analysis-modal'
        });

        const resultsHtml = this.generateResultsHTML(analysis.results);

        modal.innerHTML = `
            <div class="modal-content large">
                <div class="modal-header">
                    <h3>分析详情: ${analysis.name}</h3>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="analysis-info">
                        <div class="info-grid">
                            <div class="info-item">
                                <span class="info-label">分析时间:</span>
                                <span class="info-value">${TimeUtils.formatDate(new Date(analysis.startTime))}</span>
                            </div>
                            <div class="info-item">
                                <span class="info-label">处理记录:</span>
                                <span class="info-value">${analysis.totalRecords}</span>
                            </div>
                            <div class="info-item">
                                <span class="info-label">耗时:</span>
                                <span class="info-value">${(analysis.duration / 1000).toFixed(2)}秒</span>
                            </div>
                            <div class="info-item">
                                <span class="info-label">文件数:</span>
                                <span class="info-value">${analysis.files.length}</span>
                            </div>
                        </div>
                    </div>
                    <div class="analysis-results">
                        ${resultsHtml}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary modal-close">关闭</button>
                    <button class="btn btn-primary export-analysis-btn" data-analysis-id="${analysis.id}">导出结果</button>
                </div>
            </div>
        `;

        // 绑定关闭事件
        const closeButtons = modal.querySelectorAll('.modal-close');
        closeButtons.forEach(btn => {
            DOMUtils.on(btn, 'click', () => {
                document.body.removeChild(modal);
            });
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
     * 生成结果HTML
     * @param {Object} results - 结果对象
     * @returns {string}
     */
    generateResultsHTML(results) {
        let html = '';

        Object.keys(results).forEach(type => {
            const result = results[type];
            const typeName = this.analysisTypes[type]?.name || type;
            
            html += `
                <div class="result-section">
                    <h4>${typeName}</h4>
                    <div class="result-content">
                        ${this.generateResultContentHTML(type, result)}
                    </div>
                </div>
            `;
        });

        return html;
    }

    /**
     * 生成结果内容HTML
     * @param {string} type - 类型
     * @param {Object} result - 结果
     * @returns {string}
     */
    generateResultContentHTML(type, result) {
        switch (type) {
            case 'accuracy':
                return this.generateAccuracyHTML(result);
            case 'error':
                return this.generateErrorHTML(result);
            case 'time':
                return this.generateTimeHTML(result);
            case 'category':
                return this.generateCategoryHTML(result);
            case 'model':
                return this.generateModelHTML(result);
            default:
                return `<pre>${JSON.stringify(result, null, 2)}</pre>`;
        }
    }

    /**
     * 生成准确率HTML
     * @param {Object} result - 结果
     * @returns {string}
     */
    generateAccuracyHTML(result) {
        const optionsHtml = Object.entries(result.byOption)
            .map(([option, accuracy]) => `
                <div class="option-stat">
                    <span class="option-label">选项${option}:</span>
                    <span class="option-value">${accuracy.toFixed(2)}%</span>
                </div>
            `).join('');

        return `
            <div class="accuracy-summary">
                <div class="stat-card">
                    <h5>总体准确率</h5>
                    <div class="stat-value large">${result.overall.accuracy}%</div>
                    <div class="stat-detail">${result.overall.correct}/${result.overall.total}</div>
                </div>
            </div>
            <div class="option-stats">
                <h5>各选项准确率</h5>
                ${optionsHtml}
            </div>
        `;
    }

    /**
     * 生成错误HTML
     * @param {Object} result - 结果
     * @returns {string}
     */
    generateErrorHTML(result) {
        const patternsHtml = Object.entries(result.errorPatterns)
            .map(([pattern, data]) => `
                <div class="error-pattern">
                    <span class="pattern-name">${pattern}</span>
                    <span class="pattern-count">${data.count}次</span>
                </div>
            `).join('');

        return `
            <div class="error-summary">
                <div class="stat-card">
                    <h5>错误总数</h5>
                    <div class="stat-value large">${result.totalErrors}</div>
                    <div class="stat-detail">错误率 ${result.errorRate.toFixed(2)}%</div>
                </div>
            </div>
            <div class="error-patterns">
                <h5>常见错误模式</h5>
                ${patternsHtml}
            </div>
        `;
    }

    /**
     * 生成时间HTML
     * @param {Object} result - 结果
     * @returns {string}
     */
    generateTimeHTML(result) {
        if (!result.timeRange) {
            return '<p>无有效时间数据</p>';
        }

        const weeklyHtml = Object.entries(result.weeklyStats)
            .map(([day, stats]) => `
                <div class="time-stat">
                    <span class="time-label">${day}:</span>
                    <span class="time-value">${stats.accuracy.toFixed(1)}% (${stats.correct}/${stats.total})</span>
                </div>
            `).join('');

        return `
            <div class="time-summary">
                <p><strong>时间范围:</strong> ${TimeUtils.formatDate(result.timeRange.start)} 至 ${TimeUtils.formatDate(result.timeRange.end)}</p>
                <p><strong>总记录数:</strong> ${result.totalRecords}</p>
            </div>
            <div class="weekly-stats">
                <h5>按星期统计</h5>
                ${weeklyHtml}
            </div>
        `;
    }

    /**
     * 生成类别HTML
     * @param {Object} result - 结果
     * @returns {string}
     */
    generateCategoryHTML(result) {
        const categoriesHtml = Object.entries(result.categoryStats)
            .slice(0, 10)
            .map(([category, stats]) => `
                <div class="category-stat">
                    <span class="category-label">${category}:</span>
                    <span class="category-value">${stats.accuracy.toFixed(1)}% (${stats.correct}/${stats.total})</span>
                </div>
            `).join('');

        return `
            <div class="category-summary">
                <p><strong>类别总数:</strong> ${result.totalCategories}</p>
                ${result.bestCategory ? `<p><strong>最佳类别:</strong> ${result.bestCategory.name} (${result.bestCategory.accuracy.toFixed(2)}%)</p>` : ''}
                ${result.worstCategory ? `<p><strong>最差类别:</strong> ${result.worstCategory.name} (${result.worstCategory.accuracy.toFixed(2)}%)</p>` : ''}
            </div>
            <div class="category-stats">
                <h5>类别详情 (前10)</h5>
                ${categoriesHtml}
            </div>
        `;
    }

    /**
     * 生成模型HTML
     * @param {Object} result - 结果
     * @returns {string}
     */
    generateModelHTML(result) {
        const lengthHtml = Object.entries(result.lengthDistribution)
            .map(([range, count]) => `
                <div class="length-stat">
                    <span class="length-label">${range}字符:</span>
                    <span class="length-value">${count}条</span>
                </div>
            `).join('');

        return `
            <div class="model-summary">
                <p><strong>平均回复长度:</strong> ${result.averageLength.toFixed(0)}字符</p>
                <p><strong>回复长度范围:</strong> ${result.lengthRange.min} - ${result.lengthRange.max}字符</p>
                <p><strong>高置信度回复:</strong> ${result.confidenceIndicators.high}条</p>
            </div>
            <div class="length-distribution">
                <h5>回复长度分布</h5>
                ${lengthHtml}
            </div>
        `;
    }

    /**
     * 导出分析结果
     * @param {string} analysisId - 分析ID
     */
    exportAnalysis(analysisId) {
        const analysis = this.analysisResults.find(a => a.id === analysisId);
        if (!analysis) return;

        const exportData = {
            name: analysis.name,
            timestamp: analysis.startTime,
            files: analysis.files,
            totalRecords: analysis.totalRecords,
            results: analysis.results,
            summary: this.generateTextSummary(analysis)
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `${analysis.name}_分析结果.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showAlert('success', '分析结果已导出');
    }

    /**
     * 生成文本摘要
     * @param {Object} analysis - 分析对象
     * @returns {string}
     */
    generateTextSummary(analysis) {
        const summaries = [];
        
        Object.keys(analysis.results).forEach(type => {
            const result = analysis.results[type];
            if (result.summary) {
                summaries.push(`${this.analysisTypes[type]?.name}: ${result.summary}`);
            }
        });

        return summaries.join('\n');
    }

    /**
     * 删除分析
     * @param {string} analysisId - 分析ID
     */
    deleteAnalysis(analysisId) {
        if (confirm('确定要删除此分析结果吗？')) {
            this.analysisResults = this.analysisResults.filter(a => a.id !== analysisId);
            this.updateUI();
            this.saveAnalysisToStorage();
            this.showAlert('success', '分析结果已删除');
        }
    }

    /**
     * 更新UI
     */
    updateUI() {
        this.renderFileSelection();
        this.renderAnalysisTypes();
        this.renderAnalysisResults();
        this.updateAnalysisButton();
    }

    /**
     * 渲染文件选择列表
     */
    renderFileSelection() {
        const container = DOMUtils.$('#file-selection-list');
        if (!container) return;

        // 获取上传组件实例
        const uploadComponent = window.uploadComponent;
        if (!uploadComponent) {
            container.innerHTML = '<p class="text-muted">请先初始化上传组件</p>';
            return;
        }

        const validFiles = uploadComponent.getValidFiles();
        if (validFiles.length === 0) {
            container.innerHTML = '<p class="text-muted">暂无可分析的文件，请先上传并确认文件格式</p>';
            return;
        }

        const filesHtml = `
            <div class="file-selection-controls">
                <button class="btn btn-sm btn-secondary select-all-files-btn">全选</button>
                <button class="btn btn-sm btn-secondary deselect-all-files-btn">取消全选</button>
                <span class="selected-count">已选择: ${this.selectedFiles.length}/${validFiles.length}</span>
            </div>
            <div class="file-list">
                ${validFiles.map(file => this.createFileSelectionItem(file)).join('')}
            </div>
        `;

        container.innerHTML = filesHtml;
    }

    /**
     * 创建文件选择项
     * @param {Object} file - 文件对象
     * @returns {string}
     */
    createFileSelectionItem(file) {
        const isSelected = this.selectedFiles.includes(file.id);
        const recordCount = file.format?.statistics?.validRecords || 0;
        
        return `
            <div class="file-selection-item ${isSelected ? 'selected' : ''}">
                <label class="file-selection-label">
                    <input type="checkbox" class="file-selection-checkbox" 
                           data-file-id="${file.id}" ${isSelected ? 'checked' : ''}>
                    <div class="file-info">
                        <div class="file-name">${file.name}</div>
                        <div class="file-details">
                            <span class="record-count">${recordCount} 条记录</span>
                            <span class="file-size">${this.formatFileSize(file.size)}</span>
                            <span class="upload-time">${TimeUtils.formatDate(new Date(file.uploadTime), 'MM-DD HH:mm')}</span>
                        </div>
                    </div>
                </label>
            </div>
        `;
    }

    /**
     * 格式化文件大小
     * @param {number} bytes - 字节数
     * @returns {string}
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 全选文件
     */
    selectAllFiles() {
        const uploadComponent = window.uploadComponent;
        if (!uploadComponent) return;

        const validFiles = uploadComponent.getValidFiles();
        this.selectedFiles = validFiles.map(file => file.id);
        this.renderFileSelection();
        this.updateAnalysisButton();
    }

    /**
     * 取消全选文件
     */
    deselectAllFiles() {
        this.selectedFiles = [];
        this.renderFileSelection();
        this.updateAnalysisButton();
    }

    /**
     * 渲染分析类型
     */
    renderAnalysisTypes() {
        const container = DOMUtils.$('#analysis-types');
        if (!container) return;

        const typesHtml = Object.entries(this.analysisTypes)
            .map(([type, config]) => {
                const comingSoonBadge = config.comingSoon ? '<span class="coming-soon-badge">coming soon</span>' : '';
                const isDisabled = config.comingSoon ? 'disabled' : '';
                const disabledClass = config.comingSoon ? 'disabled' : '';
                
                return `
                    <div class="analysis-type ${disabledClass}">
                        <label class="checkbox-label">
                            <input type="checkbox" class="analysis-type-checkbox" 
                                   data-type="${type}" ${config.enabled ? 'checked' : ''} ${isDisabled}>
                            <span class="checkbox-text">
                                <strong>${config.name} ${comingSoonBadge}</strong>
                                <small>${config.description}</small>
                            </span>
                        </label>
                    </div>
                `;
            }).join('');

        container.innerHTML = typesHtml;
    }

    /**
     * 渲染分析结果
     */
    renderAnalysisResults() {
        const container = DOMUtils.$('#analysis-results');
        if (!container) return;

        if (this.analysisResults.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">暂无分析结果</p>';
            return;
        }

        const resultsHtml = this.analysisResults
            .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
            .map(analysis => this.createAnalysisResultItem(analysis))
            .join('');

        container.innerHTML = resultsHtml;
    }

    /**
     * 创建分析结果项
     * @param {Object} analysis - 分析对象
     * @returns {string}
     */
    createAnalysisResultItem(analysis) {
        const statusClass = analysis.status === 'completed' ? 'success' : 
                           analysis.status === 'failed' ? 'error' : 'warning';
        const statusText = analysis.status === 'completed' ? '已完成' : 
                          analysis.status === 'failed' ? '失败' : '进行中';

        return `
            <div class="analysis-result-item ${statusClass}" data-analysis-id="${analysis.id}">
                <div class="result-info">
                    <h4>${analysis.name}</h4>
                    <p>时间: ${TimeUtils.formatDate(new Date(analysis.startTime))} | 
                       记录: ${analysis.totalRecords} | 
                       文件: ${analysis.files.length} | 
                       状态: <span class="status ${statusClass}">${statusText}</span></p>
                    ${analysis.error ? `<p class="text-error">错误: ${analysis.error}</p>` : ''}
                </div>
                <div class="result-actions">
                    ${analysis.status === 'completed' ? `
                        <button class="btn btn-sm btn-secondary view-details-btn" data-analysis-id="${analysis.id}">查看详情</button>
                        <button class="btn btn-sm btn-secondary export-analysis-btn" data-analysis-id="${analysis.id}">导出</button>
                    ` : ''}
                    <button class="btn btn-sm btn-error delete-analysis-btn" data-analysis-id="${analysis.id}">删除</button>
                </div>
            </div>
        `;
    }

    /**
     * 更新分析按钮
     */
    updateAnalysisButton() {
        const button = DOMUtils.$('.start-analysis-btn');
        if (!button) return;

        if (this.isAnalyzing) {
            button.disabled = true;
            button.textContent = '分析中...';
            DOMUtils.addClass(button, 'loading');
        } else {
            const hasSelectedFiles = this.selectedFiles.length > 0;
            button.disabled = !hasSelectedFiles;
            button.textContent = hasSelectedFiles ? '开始分析' : '请选择文件';
            DOMUtils.removeClass(button, 'loading');
        }
    }

    /**
     * 显示进度
     * @param {boolean} show - 是否显示
     */
    showProgress(show) {
        const progressContainer = DOMUtils.$('.analysis-progress') || this.createProgressContainer();
        
        if (!progressContainer) {
            console.error('无法创建或找到进度容器');
            return;
        }
        
        if (show) {
            DOMUtils.addClass(progressContainer, 'active');
        } else {
            DOMUtils.removeClass(progressContainer, 'active');
        }
    }

    /**
     * 创建进度容器
     * @returns {Element}
     */
    createProgressContainer() {
        const analysisArea = DOMUtils.$('.analysis-container');
        if (!analysisArea) {
            console.error('找不到分析容器元素');
            return null;
        }
        const container = DOMUtils.createElement('div', {
            className: 'analysis-progress'
        });
        
        container.innerHTML = `
            <div class="progress">
                <div class="progress-bar" id="analysis-progress-bar"></div>
            </div>
            <p class="progress-text" id="analysis-progress-text">准备分析...</p>
        `;
        
        analysisArea.appendChild(container);
        return container;
    }

    /**
     * 更新进度
     * @param {number} percent - 进度百分比
     * @param {string} text - 进度文本
     */
    updateProgress(percent, text) {
        const progressBar = DOMUtils.$('#analysis-progress-bar');
        const progressText = DOMUtils.$('#analysis-progress-text');
        
        if (progressBar) {
            progressBar.style.width = `${percent}%`;
        }
        
        if (progressText) {
            progressText.textContent = text;
        }
    }

    /**
     * 显示提示信息
     * @param {string} type - 类型
     * @param {string} message - 消息
     */
    showAlert(type, message) {
        const alert = DOMUtils.createElement('div', {
            className: `alert alert-${type}`,
            role: 'alert'
        }, message);
        
        const container = DOMUtils.$('.analysis-container');
        if (container) {
            container.insertBefore(alert, container.firstChild);
        } else {
            console.error('找不到分析容器元素，无法显示提示信息');
        }
        
        // 自动移除
        setTimeout(() => {
            if (alert.parentNode) {
                alert.parentNode.removeChild(alert);
            }
        }, 5000);
    }

    /**
     * 保存分析到本地存储
     */
    saveAnalysisToStorage() {
        StorageUtils.setItem(STORAGE_KEYS.analysisResults, this.analysisResults);
    }

    /**
     * 从本地存储加载分析
     */
    loadStoredAnalysis() {
        const storedAnalysis = StorageUtils.getItem(STORAGE_KEYS.analysisResults, []);
        // 确保analysisResults始终是数组
        this.analysisResults = Array.isArray(storedAnalysis) ? storedAnalysis : [];
    }

    /**
     * 获取分析结果
     * @returns {Array}
     */
    getAnalysisResults() {
        return this.analysisResults;
    }

    /**
     * 检查是否正在分析
     * @returns {boolean}
     */
    isAnalyzing() {
        return this.isAnalyzing;
    }

    /**
     * 刷新组件
     */
    refresh() {
        this.updateUI();
    }

    /**
     * 销毁组件
     */
    destroy() {
        this.analysisResults = [];
        this.currentAnalysis = null;
        this.eventEmitter = null;
    }
}

// 导出分析组件
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AnalysisComponent;
} else {
    window.AnalysisComponent = AnalysisComponent;
}