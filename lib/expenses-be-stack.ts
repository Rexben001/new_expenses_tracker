import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as path from "path";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as kms from "aws-cdk-lib/aws-kms";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as ses from "aws-cdk-lib/aws-ses";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import { DynamoEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { StartingPosition } from "aws-cdk-lib/aws-lambda";

import { handleRoutes } from "./apigw";
import {
  AttributeType,
  BillingMode,
  ProjectionType,
  Table,
} from "aws-cdk-lib/aws-dynamodb";
import {
  CfnAccount,
  CfnStage,
  MethodLoggingLevel,
} from "aws-cdk-lib/aws-apigateway";
import {
  ManagedPolicy,
  PolicyStatement,
  Role,
  ServicePrincipal,
} from "aws-cdk-lib/aws-iam";

const IPHONE_VIDEO_BUCKET_NAME =
  "awsnewsagentstack-iphonevideobucket977048a4-v9ijkwtg6evz";
const IPHONE_VIDEO_PREFIX = "iphone-videos";
const DOLLY_MEDIA_BUCKET_NAME = "dolly-2017";
const ADMIN_EMAILS = [
  "rexben.rb@gmail.com",
  "hello@benjaminajewole.com",
  "dollyrexben@gmail.com",
  "tmgbolade.96@gmail.com",
].join(",");
const BOOKING_OWNER_EMAIL = "prettybydollzzz@gmail.com";

export class ExpensesBeStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, {
      ...props,
    });

    const table = new Table(this, "BudgetAppTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const tasksTable = new Table(this, "TasksTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const foodItemsTable = new Table(this, "FoodItemsTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const mealPlansTable = new Table(this, "MealPlansTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const shoppingTable = new Table(this, "ShoppingTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const calendarTable = new Table(this, "CalendarTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: "expiresAt",
      stream: cdk.aws_dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,
    });

    const howToTable = new Table(this, "HowToTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const wardrobeTable = new Table(this, "WardrobeTable", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const wardrobeBucket = new s3.Bucket(this, "WardrobeImageBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      cors: [
        {
          allowedHeaders: ["Content-Type"],
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT],
          allowedOrigins: ["*"],
          exposedHeaders: ["ETag"],
          maxAge: 3600,
        },
      ],
    });
    const bookingImageBucket = new s3.Bucket(this, "PrettyByDollzzzBookingImageBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [{ expiration: cdk.Duration.days(30) }],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      cors: [{
        allowedHeaders: ["Content-Type"],
        allowedMethods: [s3.HttpMethods.PUT],
        allowedOrigins: ["https://prettybydollzzz.netlify.app"],
        exposedHeaders: ["ETag"],
        maxAge: 300,
      }],
    });

    const howToSecretsKey = new kms.Key(this, "HowToSecretsKey", {
      alias: "alias/expenses-how-to-secrets",
      description: "Encrypts How-To service secret fields",
      enableKeyRotation: true,
    });

    table.addGlobalSecondaryIndex({
      indexName: "UserExpensesIndex",
      partitionKey: { name: "gsiPk", type: AttributeType.STRING },
      sortKey: { name: "gsiSk", type: AttributeType.STRING },
      projectionType: ProjectionType.ALL,
    });

    table.addGlobalSecondaryIndex({
      indexName: "UserItemsByDateIndex",
      partitionKey: { name: "dateGsiPk", type: AttributeType.STRING },
      sortKey: { name: "dateGsiSk", type: AttributeType.STRING },
      projectionType: ProjectionType.ALL,
    });

    const lambdaEnvironment = {
      TABLE_NAME: table.tableName,
      POWERTOOLS_SERVICE_NAME: "expenses-be",
      POWERTOOLS_LOG_LEVEL: "INFO",
    };
    const lambdaRuntime = cdk.aws_lambda.Runtime.NODEJS_22_X;

    const handleExpensesLambda = new NodejsFunction(this, "HandleExpensesFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleExpenses/index.ts"),
      handler: "handler",
      environment: lambdaEnvironment,
    });

    const handleBudgetsLambda = new NodejsFunction(this, "HandleBudgetFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleBudget/index.ts"),
      handler: "handler",
      environment: lambdaEnvironment,
    });

    const handleUsersLambda = new NodejsFunction(this, "HandleUsersFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleUsers/index.ts"),
      handler: "handler",
      environment: lambdaEnvironment,
    });

    const handleTasksLambda = new NodejsFunction(this, "HandleTasksFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleTasks/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: tasksTable.tableName,
      },
    });

    const handleFoodItemsLambda = new NodejsFunction(this, "HandleFoodItemsFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleFoodItems/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: foodItemsTable.tableName,
      },
    });

    const handleMealPlansLambda = new NodejsFunction(this, "HandleMealPlansFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleMealPlans/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: mealPlansTable.tableName,
        FOOD_ITEMS_TABLE_NAME: foodItemsTable.tableName,
      },
    });

    const handleShoppingLambda = new NodejsFunction(this, "HandleShoppingFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleShopping/index.ts"),
      handler: "handler",
      environment: { ...lambdaEnvironment, TABLE_NAME: shoppingTable.tableName, FOOD_ITEMS_TABLE_NAME: foodItemsTable.tableName },
    });

    const handleCalendarLambda = new NodejsFunction(this, "HandleCalendarFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleCalendar/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: calendarTable.tableName,
        USER_TABLE_NAME: table.tableName,
        ADMIN_EMAILS,
      },
    });

    const handlePublicBookingLambda = new NodejsFunction(this, "HandlePublicBookingFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handlePublicBooking/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: calendarTable.tableName,
        BOOKING_USER_ID: "e2b5c4a4-1051-705e-8904-c843af6f3cbe",
        BOOKING_IMAGE_BUCKET: bookingImageBucket.bucketName,
        ALLOWED_BOOKING_ORIGINS: "https://prettybydollzzz.netlify.app",
      },
    });

    new ses.CfnEmailIdentity(this, "PrettyByDollzzzEmailIdentity", {
      emailIdentity: BOOKING_OWNER_EMAIL,
    });

    const sendBookingConfirmationLambda = new NodejsFunction(
      this,
      "SendBookingConfirmationFn",
      {
        runtime: lambdaRuntime,
        entry: path.join(__dirname, "../src/handlers/sendBookingConfirmation/index.ts"),
        handler: "handler",
        timeout: cdk.Duration.minutes(1),
        environment: {
          ...lambdaEnvironment,
          BOOKING_EMAIL_FROM: BOOKING_OWNER_EMAIL,
          BOOKING_OWNER_EMAIL,
          PUBLIC_SITE_URL: "https://prettybydollzzz.netlify.app/",
          BOOKING_IMAGE_BUCKET: bookingImageBucket.bucketName,
          BREVO_API_KEY: process.env.BREVO_API_KEY!
        },
      }
    );
    sendBookingConfirmationLambda.addEventSource(new DynamoEventSource(calendarTable, {
      startingPosition: StartingPosition.LATEST,
      batchSize: 5,
      retryAttempts: 3,
      bisectBatchOnError: true,
    }));
    sendBookingConfirmationLambda.addToRolePolicy(new PolicyStatement({
      actions: ["ses:SendEmail"],
      resources: ["*"],
    }));
    bookingImageBucket.grantPut(handlePublicBookingLambda);
    bookingImageBucket.grantRead(sendBookingConfirmationLambda);

    const sendBookingReminderLambda = new NodejsFunction(this, "SendBookingReminderFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/sendBookingConfirmation/index.ts"),
      handler: "reminderHandler",
      timeout: cdk.Duration.minutes(1),
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: calendarTable.tableName,
        BOOKING_EMAIL_FROM: BOOKING_OWNER_EMAIL,
        PUBLIC_SITE_URL: "https://prettybydollzzz.netlify.app/",
        BREVO_API_KEY: process.env.BREVO_API_KEY!,
      },
    });
    calendarTable.grantReadWriteData(sendBookingReminderLambda);
    new events.Rule(this, "BookingReminderSchedule", {
      schedule: events.Schedule.rate(cdk.Duration.hours(1)),
      targets: [new targets.LambdaFunction(sendBookingReminderLambda)],
    });

    const handleHowToLambda = new NodejsFunction(this, "HandleHowToFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleHowTo/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        TABLE_NAME: howToTable.tableName,
        HOW_TO_KMS_KEY_ID: howToSecretsKey.keyId,
        ADMIN_EMAILS,
      },
    });

    const handleReceiptsLambda = new NodejsFunction(this, "HandleReceiptsFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleReceipts/index.ts"),
      handler: "handler",
      environment: lambdaEnvironment,
    });

    const handleVideosLambda = new NodejsFunction(this, "HandleVideosFn", {
      runtime: lambdaRuntime,
      entry: path.join(__dirname, "../src/handlers/handleVideos/index.ts"),
      handler: "handler",
      environment: {
        ...lambdaEnvironment,
        VIDEO_UPLOAD_BUCKET_NAME: IPHONE_VIDEO_BUCKET_NAME,
        VIDEO_UPLOAD_PREFIX: IPHONE_VIDEO_PREFIX,
        VIDEO_LIBRARY_PREFIX: IPHONE_VIDEO_PREFIX,
        VIDEO_LIBRARY_BUCKETS: `${IPHONE_VIDEO_BUCKET_NAME},${DOLLY_MEDIA_BUCKET_NAME}`,
        VIDEO_UPLOAD_URL_EXPIRES_SECONDS: "900",
        VIDEO_LIBRARY_URL_EXPIRES_SECONDS: "900",
        ADMIN_EMAILS,
      },
    });

    const handleWardrobeLambda = new NodejsFunction(
      this,
      "HandleWardrobeFn",
      {
        runtime: lambdaRuntime,
        entry: path.join(
          __dirname,
          "../src/handlers/handleWardrobe/index.ts"
        ),
        handler: "handler",
        environment: {
          ...lambdaEnvironment,
          TABLE_NAME: wardrobeTable.tableName,
          WARDROBE_BUCKET_NAME: wardrobeBucket.bucketName,
          WARDROBE_IMAGE_URL_EXPIRES_SECONDS: "900",
        },
      }
    );

    handleReceiptsLambda.addToRolePolicy(
      new PolicyStatement({
        actions: ["textract:AnalyzeExpense"],
        resources: ["*"],
      })
    );

    handleVideosLambda.addToRolePolicy(
      new PolicyStatement({
        actions: ["s3:ListBucket"],
        resources: [
          `arn:aws:s3:::${IPHONE_VIDEO_BUCKET_NAME}`,
          `arn:aws:s3:::${DOLLY_MEDIA_BUCKET_NAME}`,
        ],
        conditions: {
          StringLike: {
            "s3:prefix": [IPHONE_VIDEO_PREFIX, `${IPHONE_VIDEO_PREFIX}/*`, "*"],
          },
        },
      })
    );
    handleVideosLambda.addToRolePolicy(
      new PolicyStatement({
        actions: [
          "s3:DeleteObject",
          "s3:GetObject",
          "s3:PutObject",
        ],
        resources: [
          `arn:aws:s3:::${IPHONE_VIDEO_BUCKET_NAME}/${IPHONE_VIDEO_PREFIX}/*`,
        ],
      })
    );

    const handleRecurringBudgetsLambda = new NodejsFunction(
      this,
      "HandleRecurringBudgetsFn",
      {
        runtime: lambdaRuntime,
        entry: path.join(__dirname, "../src/handlers/handleRecurring/index.ts"),
        handler: "handler",
        environment: lambdaEnvironment,
      }
    );

    const rule = new cdk.aws_events.Rule(this, "RecurringBudgetsEventRule", {
      schedule: cdk.aws_events.Schedule.cron({ minute: "0", hour: "0" }), // every day at midnight UTC
    });

    rule.addTarget(
      new cdk.aws_events_targets.LambdaFunction(handleRecurringBudgetsLambda)
    );

    handleRecurringBudgetsLambda.addPermission("AllowEventBridgeInvoke", {
      principal: new cdk.aws_iam.ServicePrincipal("events.amazonaws.com"),
      sourceArn: rule.ruleArn,
    });

    // Grant the Lambda function permissions to read and write to the DynamoDB table
    table.grantReadWriteData(handleExpensesLambda);
    table.grantReadWriteData(handleBudgetsLambda);
    table.grantReadWriteData(handleUsersLambda);
    table.grantReadWriteData(handleRecurringBudgetsLambda);
    tasksTable.grantReadWriteData(handleTasksLambda);
    foodItemsTable.grantReadWriteData(handleFoodItemsLambda);
    mealPlansTable.grantReadWriteData(handleMealPlansLambda);
    // Meal creation can auto-create and link missing Food Tracker ingredients.
    foodItemsTable.grantReadWriteData(handleMealPlansLambda);
    shoppingTable.grantReadWriteData(handleShoppingLambda);
    foodItemsTable.grantReadWriteData(handleShoppingLambda);
    calendarTable.grantReadWriteData(handleCalendarLambda);
    calendarTable.grant(
      handlePublicBookingLambda,
      "dynamodb:Query",
      "dynamodb:GetItem",
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:DeleteItem"
    );
    table.grantReadWriteData(handleCalendarLambda);
    howToTable.grantReadWriteData(handleHowToLambda);
    howToSecretsKey.grantEncryptDecrypt(handleHowToLambda);
    wardrobeTable.grantReadWriteData(handleWardrobeLambda);
    wardrobeBucket.grantReadWrite(handleWardrobeLambda);

    const userPool = new cognito.UserPool(this, "ExpensesUserPool", {
      userPoolName: "expenses-user-pool",
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: {
        minLength: 6,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
      },
      userVerification: {
        emailSubject: "Verify your email for our app!",
        emailBody:
          "Hello! Thanks for signing up. Your verification code is {####}",
        emailStyle: cognito.VerificationEmailStyle.CODE,
      },
    });

    const userPoolClient = new cognito.UserPoolClient(
      this,
      "ExpensesUserPoolClient",
      {
        userPool,
        generateSecret: false,
        authFlows: {
          userPassword: true,
          custom: true,
        },
      }
    );

    userPool.addTrigger(
      cognito.UserPoolOperation.POST_CONFIRMATION,
      handleUsersLambda
    );

    const cwRole = new Role(this, "ApiGatewayCWLogsRole", {
      assumedBy: new ServicePrincipal("apigateway.amazonaws.com"),
    });
    cwRole.addManagedPolicy(
      ManagedPolicy.fromAwsManagedPolicyName(
        "service-role/AmazonAPIGatewayPushToCloudWatchLogs"
      )
    );
    const gatewayAccount = new CfnAccount(this, "ApiGatewayAccount", {
      cloudWatchRoleArn: cwRole.roleArn,
    });

    const api = new apigateway.RestApi(this, "ExpensesApi", {
      restApiName: "Expenses Service",
      description: "This service serves expenses.",
      deployOptions: {
        loggingLevel: MethodLoggingLevel.INFO,
        throttlingBurstLimit: 20,
        throttlingRateLimit: 100,
      },
    });

    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
      this,
      "ExpensesAuthorizer",
      {
        cognitoUserPools: [userPool],
      }
    );

    // Integrate Lambda with API Gateway
    const expensesIntegration = new apigateway.LambdaIntegration(
      handleExpensesLambda
    );

    const budgetsIntegration = new apigateway.LambdaIntegration(
      handleBudgetsLambda
    );

    const usersIntegration = new apigateway.LambdaIntegration(
      handleUsersLambda
    );

    const tasksIntegration = new apigateway.LambdaIntegration(
      handleTasksLambda
    );

    const foodItemsIntegration = new apigateway.LambdaIntegration(
      handleFoodItemsLambda
    );

    const mealPlansIntegration = new apigateway.LambdaIntegration(handleMealPlansLambda);
    const shoppingIntegration = new apigateway.LambdaIntegration(handleShoppingLambda);

    const calendarIntegration = new apigateway.LambdaIntegration(
      handleCalendarLambda
    );

    const howToIntegration = new apigateway.LambdaIntegration(
      handleHowToLambda
    );

    const receiptsIntegration = new apigateway.LambdaIntegration(
      handleReceiptsLambda
    );

    const videosIntegration = new apigateway.LambdaIntegration(
      handleVideosLambda
    );

    const wardrobeIntegration = new apigateway.LambdaIntegration(
      handleWardrobeLambda
    );

    new apigateway.GatewayResponse(this, "UnauthorizedResponse", {
      restApi: api,
      type: apigateway.ResponseType.UNAUTHORIZED, // 401
      responseHeaders: {
        "Access-Control-Allow-Origin": "'*'",
        "Access-Control-Allow-Headers": "'*'",
        "Access-Control-Allow-Methods": "'*'",
      },
      statusCode: "401",
      templates: {
        "application/json": JSON.stringify({ message: "Unauthorized" }),
      },
    });

    new apigateway.GatewayResponse(this, "AccessDeniedResponse", {
      restApi: api,
      type: apigateway.ResponseType.ACCESS_DENIED, // 403
      responseHeaders: {
        "Access-Control-Allow-Origin": "'*'",
        "Access-Control-Allow-Headers": "'*'",
        "Access-Control-Allow-Methods": "'*'",
      },
      statusCode: "403",
      templates: {
        "application/json": JSON.stringify({ message: "Access denied" }),
      },
    });

    handleRoutes(api, authorizer, {
      expensesIntegration,
      budgetsIntegration,
      usersIntegration,
      tasksIntegration,
      foodItemsIntegration,
      mealPlansIntegration,
      shoppingIntegration,
      calendarIntegration,
      publicBookingIntegration: new apigateway.LambdaIntegration(handlePublicBookingLambda),
      howToIntegration,
      receiptsIntegration,
      videosIntegration,
      wardrobeIntegration,
    });

    const deploymentStage = api.deploymentStage.node.defaultChild as CfnStage;
    deploymentStage.addDependency(gatewayAccount);

    new cdk.CfnOutput(this, "API Gateway URL", {
      value: api.url, // this gives you the base URL, like https://xxx.execute-api.us-east-1.amazonaws.com/prod/
      description: "The base URL of the API Gateway",
    });

    new cdk.CfnOutput(this, "UserPoolId", { value: userPool.userPoolId });
    new cdk.CfnOutput(this, "UserPoolClientId", {
      value: userPoolClient.userPoolClientId,
    });
    new cdk.CfnOutput(this, "TasksTableName", {
      value: tasksTable.tableName,
    });
    new cdk.CfnOutput(this, "FoodItemsTableName", {
      value: foodItemsTable.tableName,
    });
    new cdk.CfnOutput(this, "MealPlansTableName", { value: mealPlansTable.tableName });
    new cdk.CfnOutput(this, "ShoppingTableName", { value: shoppingTable.tableName });
    new cdk.CfnOutput(this, "CalendarTableName", {
      value: calendarTable.tableName,
    });
    new cdk.CfnOutput(this, "HowToTableName", {
      value: howToTable.tableName,
    });
    new cdk.CfnOutput(this, "WardrobeTableName", {
      value: wardrobeTable.tableName,
    });
    new cdk.CfnOutput(this, "WardrobeBucketName", {
      value: wardrobeBucket.bucketName,
    });
  }
}
