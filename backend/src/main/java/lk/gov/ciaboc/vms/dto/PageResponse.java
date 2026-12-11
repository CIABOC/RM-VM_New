package lk.gov.ciaboc.vms.dto;

import java.util.List;
import org.springframework.data.domain.Page;

/** Stable pagination envelope (independent of Spring Data's Page JSON format). */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {

    public static <T> PageResponse<T> of(Page<?> page, List<T> content) {
        return new PageResponse<>(content, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }
}
