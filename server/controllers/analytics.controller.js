
const DashboardService = require('../services/dashboard.service');
exports.getUserAnalytics = async(req, res)=>{
     const result = await DashboardService.dashboardAnalytics(req.user.id);
     res.status(200).json({
        success:true,
        ...result
     })

}