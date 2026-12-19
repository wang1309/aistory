import {
  findCreditByOrderNo,
  getUserValidCredits,
  insertCredit,
} from "@/models/credit";
import { and, asc, eq, gte, isNull, or, sql } from "drizzle-orm";
import { credits as creditsTable } from "@/db/schema";
import { db } from "@/db";
import { getIsoTimestr } from "@/lib/time";
import { getSnowId } from "@/lib/hash";
import { Order } from "@/types/order";
import { UserCredits } from "@/types/user";
import { getFirstPaidOrderByUserUuid } from "@/models/order";
import {
  findCoveringCredit,
  isCreditExpired,
  sumAvailableCredits,
} from "@/services/credit-utils";
import {
  CREATIVE_CREDIT_COST,
  NEW_USER_CREDITS,
  STANDARD_CREDIT_COST,
} from "@/lib/credit-config";

export enum CreditsTransType {
  NewUser = "new_user", // initial credits for new user
  OrderPay = "order_pay", // user pay for credits
  SystemAdd = "system_add", // system add credits
  Ping = "ping", // cost for ping api
  ChatContinue = "chat_continue", // cost for streaming continue chat
  StoryOutlineExpand = "story_outline_expand", // cost for story outline chapter expansion
  StoryGenerateCreative = "story_generate_creative", // cost for creative model story generation
  StoryGenerateStandard = "story_generate_standard", // cost for standard model generation after free quota
}

export enum CreditsAmount {
  NewUserGet = NEW_USER_CREDITS,
  PingCost = 1,
  StoryOutlineExpand = 5,
  StoryGenerateCreativeCost = CREATIVE_CREDIT_COST,
  StoryGenerateStandardCost = STANDARD_CREDIT_COST,
}

export async function getUserCredits(user_uuid: string): Promise<UserCredits> {
  let user_credits: UserCredits = {
    left_credits: 0,
  };

  try {
    const first_paid_order = await getFirstPaidOrderByUserUuid(user_uuid);
    if (first_paid_order) {
      user_credits.is_recharged = true;
    }

    const credits = await getUserValidCredits(user_uuid);
    if (credits) {
      user_credits.left_credits = sumAvailableCredits(credits);
    }

    if (user_credits.left_credits < 0) {
      user_credits.left_credits = 0;
    }

    if (user_credits.left_credits > 0) {
      user_credits.is_pro = true;
    }

    return user_credits;
  } catch (e) {
    console.log("get user credits failed: ", e);
    return user_credits;
  }
}

export async function decreaseCredits({
  user_uuid,
  trans_type,
  credits,
}: {
  user_uuid: string;
  trans_type: CreditsTransType;
  credits: number;
}) {
  try {
    await db().transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user_uuid}))`);

      const now = new Date();
      const userCredits = await tx
        .select()
        .from(creditsTable)
        .where(
          and(
            eq(creditsTable.user_uuid, user_uuid),
            or(isNull(creditsTable.expired_at), gte(creditsTable.expired_at, now))
          )
        )
        .orderBy(asc(creditsTable.expired_at));

      const selectedCredit = findCoveringCredit(userCredits, credits, now);

      if (!selectedCredit) {
        throw new Error("insufficient credits");
      }

      const new_credit: typeof creditsTable.$inferInsert = {
        trans_no: getSnowId(),
        created_at: new Date(getIsoTimestr()),
        expired_at: selectedCredit.expired_at,
        user_uuid,
        trans_type,
        credits: 0 - credits,
        order_no: selectedCredit.order_no,
      };

      await tx.insert(creditsTable).values(new_credit);
    });
  } catch (e) {
    console.log("decrease credits failed: ", e);
    throw e;
  }
}

export async function increaseCredits({
  user_uuid,
  trans_type,
  credits,
  expired_at,
  order_no,
}: {
  user_uuid: string;
  trans_type: string;
  credits: number;
  expired_at?: string;
  order_no?: string;
}) {
  try {
    const new_credit: typeof creditsTable.$inferInsert = {
      trans_no: getSnowId(),
      created_at: new Date(getIsoTimestr()),
      user_uuid: user_uuid,
      trans_type: trans_type,
      credits: credits,
      order_no: order_no || "",
      expired_at: expired_at ? new Date(expired_at) : null,
    };
    await insertCredit(new_credit);
  } catch (e) {
    console.log("increase credits failed: ", e);
    throw e;
  }
}

export async function updateCreditForOrder(order: Order) {
  try {
    const credit = await findCreditByOrderNo(order.order_no);
    if (credit) {
      // order already increased credit
      return;
    }

    await increaseCredits({
      user_uuid: order.user_uuid,
      trans_type: CreditsTransType.OrderPay,
      credits: order.credits,
      expired_at: order.expired_at,
      order_no: order.order_no,
    });
  } catch (e) {
    console.log("update credit for order failed: ", e);
    throw e;
  }
}
