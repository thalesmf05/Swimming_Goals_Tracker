const mongoose = require('mongoose');

const swimmingGoalSchema = new mongoose.Schema({
    // The start date of the current training cycle
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    targetFrequency: {
        type: Number,
        required: true,
        min: 1,
        validate: { // Make sure the targetFrequency is an integer
            validator: Number.isInteger,
            message: '{VALUE} is not an integer value'
        }
    },
    targetDistance: {
        type: Number,
        required: true,
        min: 1,
        validate: { // Make sure the targetDistance is an integer
            validator: Number.isInteger,
            message: '{VALUE} is not an integer value'
        }
    }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt fields
});

const SwimmingGoal = mongoose.model('SwimmingGoal', swimmingGoalSchema);

module.exports = SwimmingGoal;