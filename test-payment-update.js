#!/usr/bin/env node

/**
 * Test script to verify DynamoDB paymentInfo update functionality
 * Run with: node test-payment-update.js [memorialId]
 */

require('dotenv').config();
const { DynamoMemorialsClient } = require('./src/lib/dynamo/memorials-client');

async function testPaymentUpdate() {
  try {
    console.log('🔧 Testing DynamoDB paymentInfo update...');
    
    // Get memorial ID from command line or use a default
    const memorialId = process.argv[2];
    
    if (!memorialId) {
      console.error('❌ Please provide a memorial ID as an argument');
      console.log('Usage: node test-payment-update.js <memorialId>');
      process.exit(1);
    }

    const client = new DynamoMemorialsClient();
    
    console.log(`📋 Testing with memorial ID: ${memorialId}`);
    
    // First, verify the memorial exists
    console.log('1️⃣ Checking if memorial exists...');
    const existingMemorial = await client.getMemorial(memorialId);
    
    if (!existingMemorial) {
      console.error(`❌ Memorial with ID ${memorialId} not found`);
      process.exit(1);
    }
    
    console.log('✅ Memorial found:', {
      firstName: existingMemorial.firstName,
      lastName: existingMemorial.lastName,
      status: existingMemorial.status,
      visibility: existingMemorial.visibility,
      hasExistingPaymentInfo: !!existingMemorial.paymentInfo
    });
    
    // Create test payment info
    const testPaymentInfo = {
      paymentId: `test_payment_${Date.now()}`,
      paymentAmount: 4900, // $49.00 in cents
      paymentDate: new Date().toISOString(),
      paymentStatus: 'paid',
      planId: 'price_test_basic'
    };

    console.log('2️⃣ Attempting to update memorial with paymentInfo...');
    console.log('Test paymentInfo:', JSON.stringify(testPaymentInfo, null, 2));

    // Attempt the update
    const updateData = {
      paymentInfo: testPaymentInfo,
      status: 'ACTIVE',
      visibility: 'PUBLIC'
    };

    await client.updateMemorial(memorialId, updateData);
    console.log('✅ Memorial update completed successfully');

    // Verify the update
    console.log('3️⃣ Verifying the update...');
    const updatedMemorial = await client.getMemorial(memorialId);
    
    if (!updatedMemorial) {
      console.error('❌ Memorial not found after update');
      process.exit(1);
    }

    console.log('Updated memorial paymentInfo:', {
      hasPaymentInfo: !!updatedMemorial.paymentInfo,
      paymentInfo: updatedMemorial.paymentInfo,
      status: updatedMemorial.status,
      visibility: updatedMemorial.visibility
    });

    if (updatedMemorial.paymentInfo) {
      console.log('🎉 SUCCESS: paymentInfo was successfully saved to DynamoDB!');
      
      // Verify all fields were saved correctly
      const savedInfo = updatedMemorial.paymentInfo;
      const allFieldsCorrect = 
        savedInfo.paymentId === testPaymentInfo.paymentId &&
        savedInfo.paymentAmount === testPaymentInfo.paymentAmount &&
        savedInfo.paymentStatus === testPaymentInfo.paymentStatus &&
        savedInfo.planId === testPaymentInfo.planId;
        
      if (allFieldsCorrect) {
        console.log('✅ All paymentInfo fields saved correctly');
      } else {
        console.log('⚠️  Some paymentInfo fields may not have saved correctly');
        console.log('Expected:', testPaymentInfo);
        console.log('Actual:', savedInfo);
      }
    } else {
      console.log('❌ FAILED: paymentInfo was not saved to DynamoDB');
      console.log('This indicates an issue with the DynamoDB update operation');
    }

  } catch (error) {
    console.error('❌ Test failed with error:', {
      name: error.name,
      message: error.message,
      code: error.code,
      statusCode: error.statusCode
    });
    
    // Provide specific guidance based on error type
    if (error.name === 'ValidationException') {
      console.log('🔍 This is a DynamoDB validation error. Check your data types and required fields.');
    } else if (error.name === 'ResourceNotFoundException') {
      console.log('🔍 The DynamoDB table was not found. Check your table name and AWS region.');
    } else if (error.code === 'UnauthorizedOperation' || error.code === 'AccessDenied') {
      console.log('🔍 This is an AWS permissions issue. Check your IAM credentials and policies.');
    } else if (error.code === 'NetworkingError') {
      console.log('🔍 This is a network connectivity issue. Check your AWS region and network.');
    }
    
    process.exit(1);
  }
}

// Run the test
testPaymentUpdate();