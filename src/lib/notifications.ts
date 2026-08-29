import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { sendPushToUser } from "@/lib/push";
import {
  NotificationAudience,
  NotificationChannel,
  NotificationType,
  type Order,
} from "@prisma/client";

async function notifyCustomerEmail(order: Order, type: NotificationType, subject: string, html: string) {
  await prisma.notification.create({
    data: {
      merchantId: order.merchantId,
      audience: NotificationAudience.CUSTOMER,
      type,
      channel: NotificationChannel.EMAIL,
      title: subject,
      body: html,
      orderId: order.id,
      sentAt: new Date(),
    },
  });
  if (order.customerEmail) {
    await sendEmail(order.customerEmail, subject, html).catch((e) => console.error("email failed", e));
  }
}

async function notifyMerchantUsers(
  merchantId: string,
  type: NotificationType,
  title: string,
  body: string,
  orderId?: string
) {
  const merchantUsers = await prisma.merchantUser.findMany({
    where: { merchantId },
    include: { user: true },
  });
  await Promise.all(
    merchantUsers.map(async (mu) => {
      await prisma.notification.create({
        data: {
          merchantId,
          userId: mu.userId,
          audience: NotificationAudience.MERCHANT,
          type,
          channel: NotificationChannel.PUSH,
          title,
          body,
          orderId,
          sentAt: new Date(),
        },
      });
      await sendPushToUser(mu.userId, { title, body, url: orderId ? `/merchant/orders/${orderId}` : "/merchant/orders" });
      if (mu.user.email) {
        await sendEmail(mu.user.email, title, `<p>${body}</p>`).catch(() => {});
      }
    })
  );
}

export async function notifyOrderPlaced(order: Order, merchantName: string) {
  await notifyCustomerEmail(
    order,
    NotificationType.ORDER_PLACED,
    `Order confirmed — ${merchantName}`,
    `<p>Hi ${order.customerName},</p><p>Your preorder <strong>${order.id}</strong> with ${merchantName} is confirmed for ${order.fulfilmentDate.toDateString()}.</p><p>Payment is collected by the merchant at ${order.fulfilmentType === "PICKUP" ? "pickup" : "delivery"} — nothing to pay in the app.</p><p>You can cancel any time before it's picked up or delivered from your order history.</p>`
  );
  await notifyMerchantUsers(
    order.merchantId,
    NotificationType.NEW_PREORDER,
    "New preorder received",
    `${order.customerName} placed a preorder for ${order.fulfilmentDate.toDateString()}.`,
    order.id
  );
}

export async function notifyOrderCancelled(order: Order, merchantName: string) {
  await notifyCustomerEmail(
    order,
    NotificationType.ORDER_CANCELLED,
    `Order cancelled — ${merchantName}`,
    `<p>Hi ${order.customerName},</p><p>Your order <strong>${order.id}</strong> has been cancelled as requested.</p>`
  );
  await notifyMerchantUsers(
    order.merchantId,
    NotificationType.ORDER_CANCELLED,
    "Customer cancelled an order",
    `${order.customerName} cancelled their order for ${order.fulfilmentDate.toDateString()}. No need to prepare it.`,
    order.id
  );
}

export async function notifyUnpaidReminder(order: Order, merchantName: string) {
  await notifyMerchantUsers(
    order.merchantId,
    NotificationType.UNPAID_REMINDER,
    "Unpaid order nearing fulfilment",
    `Order ${order.id} for ${order.customerName} is still UNPAID and due ${order.fulfilmentDate.toDateString()}.`,
    order.id
  );
}

export async function notifyUpcomingReminder(order: Order, merchantName: string) {
  await notifyCustomerEmail(
    order,
    NotificationType.ORDER_REMINDER,
    `Reminder: your order is coming up — ${merchantName}`,
    `<p>Hi ${order.customerName},</p><p>Just a reminder — your preorder <strong>${order.id}</strong> with ${merchantName} is scheduled for ${order.fulfilmentDate.toDateString()}.</p>`
  );
}
