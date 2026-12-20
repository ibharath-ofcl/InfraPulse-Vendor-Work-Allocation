package com.infrapulse.common.tx;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.function.Supplier;

/**
 * Splits short ACID database transactions around external blocking HTTP calls
 * so HikariCP database connections are never held idle during slow AI inference.
 */
@Component
public class TransactionHelper {

    private final TransactionTemplate writeTemplate;
    private final TransactionTemplate readOnlyTemplate;

    public TransactionHelper(@Autowired(required = false) PlatformTransactionManager txManager) {
        if (txManager != null) {
            this.writeTemplate = new TransactionTemplate(txManager);
            this.readOnlyTemplate = new TransactionTemplate(txManager);
            this.readOnlyTemplate.setReadOnly(true);
        } else {
            this.writeTemplate = null;
            this.readOnlyTemplate = null;
        }
    }

    public <T> T write(Supplier<T> action) {
        if (writeTemplate == null) {
            return action.get();
        }
        return writeTemplate.execute(status -> action.get());
    }

    public void writeVoid(Runnable action) {
        write(() -> {
            action.run();
            return null;
        });
    }

    public <T> T readOnly(Supplier<T> action) {
        if (readOnlyTemplate == null) {
            return action.get();
        }
        return readOnlyTemplate.execute(status -> action.get());
    }

    public <T> T requiresNewWrite(TransactionTemplate baseTemplate, Supplier<T> action) {
        if (baseTemplate == null || baseTemplate.getTransactionManager() == null) {
            return action.get();
        }
        TransactionTemplate requiresNew = new TransactionTemplate(baseTemplate.getTransactionManager());
        requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return requiresNew.execute(status -> action.get());
    }
}
