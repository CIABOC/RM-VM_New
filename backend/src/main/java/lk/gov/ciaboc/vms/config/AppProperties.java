package lk.gov.ciaboc.vms.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(String timeZone, Cors cors, Admin admin) {

    public record Cors(List<String> allowedOrigins) {
    }

    public record Admin(String username, String password, String fullName, boolean resetPasswordOnStart) {
    }
}
